package com.soltura.backend.audio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Started by make-audio.sh. Records the suggested cards that have no audio yet, half with a woman's voice and half
 * with a man's. Each recording is saved as soon as it is made, so it can be stopped and started again.
 */
@Component
@ConditionalOnProperty("app.make-audio")
class MakeAudioRunner implements ApplicationRunner {

    private static final Map<String, List<String>> VOICES = Map.of(
            "ES", List.of("gabi-agent", "fidel-agent"),
            "FR", List.of("isabelle-agent", "romain-agent"));
    private static final Map<String, String> LOCALES = Map.of("ES", "es-MX", "FR", "fr-FR");

    private static final int SAMPLE_RATE = 24_000;
    private static final int WINDOW = SAMPLE_RATE / 50;
    private static final double SPEECH_LEVEL = 0.1;
    private static final double HIGHEST_PEAK = 0.85;
    private static final int MIN_SAMPLES = SAMPLE_RATE / 5;
    /** Longer than any silence inside a word or short phrase. */
    private static final int STRAY_SOUND_GAP = 15;
    private static final int SILENCE_AT_END = 10;

    /** The free plan allows one request a second. */
    private static final long MILLIS_BETWEEN_REQUESTS = 1050;
    private static final int ATTEMPTS = 6;

    /** Exit codes: make-audio.sh tries again after a lost connection, but not if Speechify refuses. */
    private static final int CONNECTION_LOST = 1;
    private static final int REFUSED = 2;

    private record Text(String language, String text) {
    }

    private record Speech(String audio_data) {
    }

    private final JdbcClient jdbcClient;
    private final ConfigurableApplicationContext context;
    private final RestClient restClient;
    private final String apiKey;
    private final int limit;
    private long nextRequestAt;

    MakeAudioRunner(
            JdbcClient jdbcClient,
            ConfigurableApplicationContext context,
            @Value("${SPEECHIFY_API_KEY:}") String apiKey,
            @Value("${app.make-audio.limit:100000}") int limit) {
        this.jdbcClient = jdbcClient;
        this.context = context;
        this.apiKey = apiKey.strip();
        this.limit = limit;
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofSeconds(60));
        this.restClient = RestClient.builder()
                .baseUrl("https://api.speechify.ai/v1")
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        int status = REFUSED;
        if (apiKey.isEmpty()) {
            System.err.println("Add SPEECHIFY_API_KEY to backend/.env first.");
        } else {
            status = makeAll();
        }
        int result = status;
        System.exit(SpringApplication.exit(context, () -> result));
    }

    private int makeAll() throws IOException, InterruptedException {
        List<Text> missing = missing();
        Map<String, Integer> recorded = new HashMap<>();
        jdbcClient.sql("select voice, count(*) from audio_clips group by voice")
                .query(row -> {
                    recorded.put(row.getString(1), row.getInt(2));
                });
        System.out.printf("%d recordings to make%n", missing.size());
        int made = 0;
        int skipped = 0;
        for (Text text : missing) {
            List<String> voices = VOICES.get(text.language());
            String lessUsed = recorded.getOrDefault(voices.get(0), 0) <= recorded.getOrDefault(voices.get(1), 0)
                    ? voices.get(0)
                    : voices.get(1);
            String voice = Pronouncer.voiceFor(text.language(), text.text()).orElse(lessUsed);
            byte[] sound;
            try {
                sound = speak(text, voice);
            } catch (RestClientException e) {
                System.err.printf("Stopped after %d: %s%n", made, e.getMessage());
                return e instanceof HttpClientErrorException ? REFUSED : CONNECTION_LOST;
            }
            ShortBuffer samples = ByteBuffer.wrap(sound).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
            if (samples.remaining() < MIN_SAMPLES || !evenOutVolume(samples)) {
                System.err.printf("Skipped, no usable sound: %s%n", text);
                skipped++;
                continue;
            }
            jdbcClient.sql("""
                    insert into audio_clips (language_code, spoken_text, voice, mp3) values (?, ?, ?, ?)
                    on conflict do nothing
                    """).params(text.language(), text.text(), voice, toMp3(sound, spokenLength(samples, text.text()))).update();
            recorded.merge(voice, 1, Integer::sum);
            made++;
            if (made % 100 == 0) {
                System.out.printf("%d of %d%n", made, missing.size());
            }
        }
        System.out.printf("Done. Made %d, skipped %d.%n", made, skipped);
        return 0;
    }

    private List<Text> missing() {
        return jdbcClient.sql("""
                        select language_code, text
                        from (
                            select d.language_code, spoken_text(c.front) as text, min(d.size) as deck_size
                            from suggested_cards c
                            join (
                                select suggested_deck_id, language_code, count(*) as size
                                from suggested_decks
                                join suggested_cards using (suggested_deck_id)
                                group by suggested_deck_id
                            ) d using (suggested_deck_id)
                            where d.language_code in ('ES', 'FR')
                            group by 1, 2
                        ) texts
                        where text ~ '[[:alpha:]]' and not exists (
                            select 1 from audio_clips a
                            where a.language_code = texts.language_code and a.spoken_text = texts.text)
                        -- Small decks first, so they are ready sooner. Shuffled, so each gets an even mix of voices.
                        order by deck_size, md5(text), language_code
                        limit ?
                        """)
                .param(limit)
                .query((row, index) -> new Text(row.getString(1), row.getString(2)))
                .list();
    }

    private byte[] speak(Text text, String voice) throws InterruptedException {
        for (int attempt = 1; ; attempt++) {
            Thread.sleep(Math.max(0, nextRequestAt - System.currentTimeMillis()));
            nextRequestAt = System.currentTimeMillis() + MILLIS_BETWEEN_REQUESTS;
            try {
                Speech speech = restClient.post()
                        .uri("/audio/speech")
                        .header("Authorization", "Bearer " + apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of(
                                "input", Pronouncer.say(text.language(), text.text()),
                                "voice_id", voice,
                                "language", LOCALES.get(text.language()),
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

    /**
     * How many samples to keep. Drops the silence at the end and, for texts with no pause of their own, anything
     * heard after a long silence, because the voice sometimes adds a stray sound there.
     */
    static int spokenLength(ShortBuffer samples, String text) {
        boolean hasPause = text.matches(".*[,;:.?!…/].*[\\p{L}].*");
        int lastSpoken = -1;
        for (int window = 0; window < samples.limit() / WINDOW; window++) {
            double sum = 0;
            for (int i = window * WINDOW; i < (window + 1) * WINDOW; i++) {
                double sample = samples.get(i) / 32768.0;
                sum += sample * sample;
            }
            if (Math.sqrt(sum / WINDOW) > SPEECH_LEVEL / 20) {
                if (!hasPause && lastSpoken >= 0 && window - lastSpoken > STRAY_SOUND_GAP) {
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
                    "ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", String.valueOf(SAMPLE_RATE), "-ac", "1",
                    "-i", raw.toString(), "-b:a", "48k", "-map_metadata", "-1", mp3.toString())
                    .inheritIO().start().waitFor();
            if (status != 0) {
                throw new IOException("ffmpeg could not make the MP3");
            }
            return Files.readAllBytes(mp3);
        } finally {
            Files.delete(raw);
            Files.delete(mp3);
        }
    }
}
