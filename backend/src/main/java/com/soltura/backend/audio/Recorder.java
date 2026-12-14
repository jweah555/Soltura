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
import java.util.Optional;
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
    /** A sentence without punctuation shouldn't have a silence longer than this. */
    private static final int LONGEST_PAUSE = 10;
    /** What is kept on each side of a pause that has to be shortened, so quiet sounds next to it aren't lost. */
    private static final int KEPT_PAUSE = 3;
    /** A short sound after a long silence at the end of a sentence isn't part of it. */
    private static final int GAP_BEFORE_STRAY = 30;
    private static final int LONGEST_STRAY = 13;
    /** Words. */
    private static final int LONGEST_PHRASE = 3;
    private static final int MAX_TRIES = 3;

    /** The free plan allows one request a second. */
    private static final long MILLIS_BETWEEN_REQUESTS = 1050;
    private static final int ATTEMPTS = 6;

    private record Speech(String audio_data) {
    }

    /** The samples are a view of the sound. The pause is the longest one, in windows. */
    private record Take(String voice, byte[] sound, ShortBuffer samples, int length, int pause) {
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
        List<String> voices = Pronouncer.voiceFor(language, text).map(List::of).orElseGet(() -> {
            List<String> both = VOICES.get(language);
            return ThreadLocalRandom.current().nextBoolean() ? both : both.reversed();
        });
        Take best = null;
        for (String input : inputs(Pronouncer.say(language, text), text)) {
            for (String voice : voices) {
                Optional<Take> take = take(language, input, voice, text);
                if (take.isPresent() && (best == null || take.get().pause() < best.pause())) {
                    best = take.get();
                }
                if (best != null && best.pause() <= LONGEST_PAUSE) {
                    save(language, text, best);
                    return true;
                }
            }
        }
        if (best == null) {
            return false;
        }
        save(language, text, best);
        return true;
    }

    /** The same voice nearly always pauses in the same places, but another ending can change that. */
    static List<String> inputs(String sentence, String text) {
        if (!isPlainSentence(text) || !sentence.matches(".*[^.?!…\\s]\\s*[.!]")) {
            return List.of(sentence);
        }
        String words = sentence.replaceFirst("\\s*[.!]$", "");
        return List.of(sentence, words + "…", words + (sentence.endsWith("!") ? "." : " !"));
    }

    private Optional<Take> take(String language, String input, String voice, String text) throws InterruptedException {
        for (int tries = 0; tries < MAX_TRIES; tries++) {
            byte[] sound = speak(language, input, voice);
            ShortBuffer samples = ByteBuffer.wrap(sound).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
            if (samples.remaining() >= MIN_SAMPLES && evenOutVolume(samples) && !startsCutOff(samples)) {
                int length = spokenLength(samples, text);
                int pause = isPlainSentence(text) ? longestPause(samples, length) : 0;
                return Optional.of(new Take(voice, sound, samples, length, pause));
            }
        }
        return Optional.empty();
    }

    private void save(String language, String text, Take take) throws IOException, InterruptedException {
        int length = take.pause() > LONGEST_PAUSE ? shortenPauses(take.samples(), take.length()) : take.length();
        jdbcClient.sql("""
                insert into audio_clips (language_code, spoken_text, voice, mp3) values (?, ?, ?, ?)
                on conflict do nothing
                """).params(language, text, take.voice(), toMp3(take.sound(), length)).update();
    }

    private byte[] speak(String language, String input, String voice) throws InterruptedException {
        for (int attempt = 1; ; attempt++) {
            Thread.sleep(Math.max(0, nextRequestAt - System.currentTimeMillis()));
            nextRequestAt = System.currentTimeMillis() + MILLIS_BETWEEN_REQUESTS;
            try {
                Speech speech = restClient.post()
                        .uri("/audio/speech")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of(
                                "input", input,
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
     * How many samples to keep. Drops the silence at the end, and stray sounds the voice sometimes adds there. After a
     * word or short phrase, that is anything after a long silence. Sentences can have pauses of their own, so only a
     * short sound after a very long silence is dropped, and nothing if the text has punctuation inside.
     */
    static int spokenLength(ShortBuffer samples, String text) {
        boolean isShort = !hasPunctuationInside(text) && text.split(" ").length <= LONGEST_PHRASE;
        int longestGap = text.contains(" ") ? GAP_IN_PHRASE : GAP_IN_WORD;
        int end = 0;
        int endBeforeGap = 0;
        int startAfterGap = 0;
        for (int window = 0; window < samples.limit() / WINDOW; window++) {
            if (isSpoken(samples, window)) {
                int gap = window - end;
                if (isShort && end > 0 && gap >= longestGap) {
                    break;
                }
                if (end > 0 && gap >= LONGEST_PAUSE) {
                    endBeforeGap = end;
                    startAfterGap = window;
                }
                end = window + 1;
            }
        }
        if (isPlainSentence(text) && endBeforeGap > 0
                && startAfterGap - endBeforeGap >= GAP_BEFORE_STRAY && end - startAfterGap <= LONGEST_STRAY) {
            end = endBeforeGap;
        }
        return Math.min(samples.limit(), (end + SILENCE_AT_END) * WINDOW);
    }

    private static boolean isPlainSentence(String text) {
        return !hasPunctuationInside(text) && text.split(" ").length > LONGEST_PHRASE;
    }

    private static boolean hasPunctuationInside(String text) {
        return text.matches(".*[,;:.?!…/].*[\\p{L}].*");
    }

    private static boolean isSpoken(ShortBuffer samples, int window) {
        double sum = 0;
        for (int i = window * WINDOW; i < (window + 1) * WINDOW; i++) {
            double sample = samples.get(i) / 32768.0;
            sum += sample * sample;
        }
        return Math.sqrt(sum / WINDOW) > SPEECH_LEVEL / 20;
    }

    /** The longest silence between spoken parts, in windows. */
    static int longestPause(ShortBuffer samples, int length) {
        int longest = 0;
        int end = 0;
        for (int window = 0; window < length / WINDOW; window++) {
            if (isSpoken(samples, window)) {
                if (end > 0) {
                    longest = Math.max(longest, window - end);
                }
                end = window + 1;
            }
        }
        return longest;
    }

    /** Takes the middle out of long pauses by moving the rest forward. Returns the new length. */
    static int shortenPauses(ShortBuffer samples, int length) {
        int kept = 0;
        int copied = 0;
        int end = 0;
        for (int window = 0; window < length / WINDOW; window++) {
            if (isSpoken(samples, window)) {
                if (end > 0 && window - end > LONGEST_PAUSE) {
                    int cutFrom = (end + KEPT_PAUSE) * WINDOW;
                    samples.put(kept, samples, copied, cutFrom - copied);
                    kept += cutFrom - copied;
                    copied = (window - KEPT_PAUSE) * WINDOW;
                }
                end = window + 1;
            }
        }
        samples.put(kept, samples, copied, length - copied);
        return kept + length - copied;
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
