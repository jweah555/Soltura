package com.soltura.backend.audio;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;

import java.io.IOException;
import java.util.List;

/**
 * Started by make-audio.sh. Records the suggested cards that have no audio yet, and their example sentences. Each recording is saved as soon as it
 * is made, so it can be stopped and started again.
 */
@Component
@ConditionalOnBooleanProperty("app.make-audio")
class MakeAudioRunner implements ApplicationRunner {

    /** Exit codes: make-audio.sh tries again after a lost connection, but not if Speechify refuses. */
    private static final int CONNECTION_LOST = 1;
    private static final int REFUSED = 2;

    private record Text(String language, String text) {
    }

    private final JdbcClient jdbcClient;
    private final ConfigurableApplicationContext context;
    private final Recorder recorder;
    private final int limit;

    MakeAudioRunner(
            JdbcClient jdbcClient,
            ConfigurableApplicationContext context,
            Recorder recorder,
            @Value("${app.make-audio.limit:100000}") int limit) {
        this.jdbcClient = jdbcClient;
        this.context = context;
        this.recorder = recorder;
        this.limit = limit;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        int status = REFUSED;
        if (recorder.isReady()) {
            status = makeAll();
        } else {
            System.err.println("Add SPEECHIFY_API_KEY to backend/.env first.");
        }
        int result = status;
        System.exit(SpringApplication.exit(context, () -> result));
    }

    private int makeAll() throws IOException, InterruptedException {
        List<Text> missing = missing();
        System.out.printf("%d recordings to make%n", missing.size());
        int made = 0;
        int skipped = 0;
        for (Text text : missing) {
            try {
                if (!recorder.record(text.language(), text.text())) {
                    System.err.printf("Skipped, no usable sound: %s%n", text);
                    skipped++;
                    continue;
                }
            } catch (RestClientException e) {
                System.err.printf("Stopped after %d: %s%n", made, e.getMessage());
                return e instanceof HttpClientErrorException ? REFUSED : CONNECTION_LOST;
            }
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
                            select d.language_code, spoken.text, min(d.size) as deck_size
                            from suggested_cards c
                            join (
                                select suggested_deck_id, language_code, count(*) as size
                                from suggested_decks
                                join suggested_cards using (suggested_deck_id)
                                group by suggested_deck_id
                            ) d using (suggested_deck_id)
                            cross join lateral (values (spoken_text(c.front)), (example_sentence(c.back))) spoken (text)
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
}
