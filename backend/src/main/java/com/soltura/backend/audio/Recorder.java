package com.soltura.backend.audio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.ShortBuffer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

/** Makes a recording of a text with Speechify and saves it. Needs the lame program to make MP3s. */
@Component
class Recorder {

    private static final Map<String, List<String>> VOICES = Map.of(
            "EN", List.of("carly", "dominic_32"),
            "ES", List.of("gabi-agent", "fidel-agent"),
            "FR", List.of("isabelle-agent", "romain-agent"));
    private static final Map<String, String> LOCALES = Map.of("EN", "en-US", "ES", "es-MX", "FR", "fr-FR");

    private static final int SAMPLE_RATE = 24_000;
    private static final int WINDOW = SAMPLE_RATE / 50;
    private static final double SPEECH_LEVEL = 0.1;
    private static final double HIGHEST_PEAK = 0.85;
    private static final int MIN_SAMPLES = SAMPLE_RATE / 5;
    /** Longer than any silence inside a word, and inside a short phrase. */
    private static final int GAP_IN_WORD = 8;
    private static final int GAP_IN_PHRASE = 15;
    private static final int SILENCE_AT_END = 10;
    /** Words. */
    private static final int LONGEST_PHRASE = 3;
    private static final int MAX_TRIES = 3;

    /** The free plan allows one request a second. */
    private static final long MILLIS_BETWEEN_REQUESTS = 1050;
    private static final int ATTEMPTS = 6;

    private record Speech(String audio_data) {
    }

    private final JdbcClient jdbcClient;
    private final RestClient restClient;
    private final String apiKey;
    private long nextRequestAt;

    Recorder(JdbcClient jdbcClient, @Value("${SPEECHIFY_API_KEY:}") String apiKey) {
        this.jdbcClient = jdbcClient;
        this.apiKey = apiKey.strip();
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofSeconds(60));
        this.restClient = RestClient.builder()
                .baseUrl("https://api.speechify.ai/v1")
                .requestFactory(requestFactory)
                .build();
    }

    boolean isReady() {
        return !apiKey.isEmpty();
    }

    /** Returns false if the voice made no usable sound. */
    boolean record(String language, String text) throws IOException, InterruptedException {
        // Picked at random, so about half the recordings have a woman's voice and half a man's.
        String voice = Pronouncer.voiceFor(language, text)
                .orElseGet(() -> VOICES.get(language).get(ThreadLocalRandom.current().nextInt(2)));
        byte[] sound;
        ShortBuffer samples;
        int tries = 0;
        do {
            if (tries++ == MAX_TRIES) {
                return false;
            }
            sound = speak(language, text, voice);
            samples = ByteBuffer.wrap(sound).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
        } while (samples.remaining() < MIN_SAMPLES || !evenOutVolume(samples) || startsCutOff(samples));
        jdbcClient.sql("""
                insert into audio_clips (language_code, spoken_text, voice, mp3) values (?, ?, ?, ?)
                on conflict do nothing
                """).params(language, text, voice, toMp3(sound, spokenLength(samples, text))).update();
        return true;
    }

    private byte[] speak(String language, String text, String voice) throws InterruptedException {
        for (int attempt = 1; ; attempt++) {
            Thread.sleep(Math.max(0, nextRequestAt - System.currentTimeMillis()));
            nextRequestAt = System.currentTimeMillis() + MILLIS_BETWEEN_REQUESTS;
            try {
                Speech speech = restClient.post()
                        .uri("/audio/speech")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of(
                                "input", Pronouncer.say(language, text),
                                "voice_id", voice,
                                "language", LOCALES.get(language),
                                "model", "simba-3.0",
                                "output_format", "pcm_" + SAMPLE_RATE))
                        .retrieve()
                        .body(Speech.class);
                return Base64.getDecoder().decode(speech.audio_data());
            } catch (RestClientException e) {
                boolean refused = e instanceof HttpClientErrorException error && error.getStatusCode().value() != 429;
                if (refused || attempt == ATTEMPTS) {
                    throw e;
                }
                Thread.sleep(Duration.ofSeconds(1L << attempt));
            }
        }
    }

    /** Makes the spoken parts equally loud in every recording. Returns false if there is only silence. */
    static boolean evenOutVolume(ShortBuffer samples) {
        double peak = 0;
        double loudest = 0;
        double[] levels = new double[samples.limit() / WINDOW];
        for (int window = 0; window < levels.length; window++) {
            double sum = 0;
            for (int i = window * WINDOW; i < (window + 1) * WINDOW; i++) {
                double sample = samples.get(i) / 32768.0;
                peak = Math.max(peak, Math.abs(sample));
                sum += sample * sample;
            }
            levels[window] = sum / WINDOW;
            loudest = Math.max(loudest, levels[window]);
        }
        if (peak < 0.01) {
            return false;
        }
        double sum = 0;
        int speaking = 0;
        for (double level : levels) {
            if (level > loudest / 100) {
                sum += level;
                speaking++;
            }
        }
        double gain = Math.min(SPEECH_LEVEL / Math.sqrt(sum / speaking), HIGHEST_PEAK / peak);
        for (int i = 0; i < samples.limit(); i++) {
            samples.put(i, (short) Math.clamp(Math.round(samples.get(i) * gain), Short.MIN_VALUE, Short.MAX_VALUE));
        }
        return true;
    }

    /** True if the first hundredth of a second is already loud, which means the start of the word is missing. */
    static boolean startsCutOff(ShortBuffer samples) {
        double sum = 0;
        for (int i = 0; i < WINDOW / 2; i++) {
            double sample = samples.get(i) / 32768.0;
            sum += sample * sample;
        }
        return Math.sqrt(sum / (WINDOW / 2)) > SPEECH_LEVEL / 10;
    }

    /**
     * How many samples to keep. Drops the silence at the end. After a word or short phrase, also drops anything heard
     * after a long silence, because the voice sometimes adds a stray sound there. Sentences have pauses of their own.
     */
    static int spokenLength(ShortBuffer samples, String text) {
        boolean hasPause = text.matches(".*[,;:.?!…/].*[\\p{L}].*") || text.split(" ").length > LONGEST_PHRASE;
        int longestGap = text.contains(" ") ? GAP_IN_PHRASE : GAP_IN_WORD;
        int lastSpoken = -1;
        for (int window = 0; window < samples.limit() / WINDOW; window++) {
            double sum = 0;
            for (int i = window * WINDOW; i < (window + 1) * WINDOW; i++) {
                double sample = samples.get(i) / 32768.0;
                sum += sample * sample;
            }
            if (Math.sqrt(sum / WINDOW) > SPEECH_LEVEL / 20) {
                if (!hasPause && lastSpoken >= 0 && window - lastSpoken > longestGap) {
                    break;
                }
                lastSpoken = window;
            }
        }
        return Math.min(samples.limit(), (lastSpoken + 1 + SILENCE_AT_END) * WINDOW);
    }

    private static byte[] toMp3(byte[] sound, int length) throws IOException, InterruptedException {
        Path raw = Files.createTempFile("soltura", ".pcm");
        Path mp3 = Files.createTempFile("soltura", ".mp3");
        try {
            Files.write(raw, Arrays.copyOf(sound, length * Short.BYTES));
            int status = new ProcessBuilder(
                    "lame", "--quiet", "-r", "-s", String.valueOf(SAMPLE_RATE / 1000), "--bitwidth", "16", "--signed",
                    "--little-endian", "-m", "m", "--cbr", "-b", "48", raw.toString(), mp3.toString())
                    .inheritIO().start().waitFor();
            if (status != 0) {
                throw new IOException("lame could not make the MP3");
            }
            return Files.readAllBytes(mp3);
        } finally {
            Files.delete(raw);
            Files.delete(mp3);
        }
    }
}
