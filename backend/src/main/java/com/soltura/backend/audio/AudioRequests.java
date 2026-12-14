package com.soltura.backend.audio;

import com.soltura.backend.language.Language;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.client.HttpClientErrorException;

import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Records the cards people write, one at a time in the background. Waiting texts are kept in the database, so a
 * restart only pauses the work. It never checks on a timer, because that would keep the database awake.
 */
@Service
public class AudioRequests {

    private static final Logger log = LoggerFactory.getLogger(AudioRequests.class);

    /** Longer fronts are passages rather than cards. */
    private static final int LONGEST_TEXT = 500;
    /** Characters. The rest of a bigger import is recorded over the following days. */
    private static final int DAILY_LIMIT_PER_USER = 15_000;
    /** Characters, for everyone together. Speechify's free plan allows 500,000. */
    private static final int MONTHLY_LIMIT = 450_000;
    private static final int MAX_FAILURES = 3;

    private record Added() {
    }

    private record Request(Long id, Long userId, String language, String text) {
    }

    private final JdbcClient jdbcClient;
    private final Recorder recorder;
    private final ApplicationEventPublisher events;
    /** Holds one run and one more after it, which picks up anything added meanwhile. */
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(
            1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1),
            Thread.ofPlatform().name("audio-requests").daemon().factory(),
            new ThreadPoolExecutor.DiscardPolicy());

    AudioRequests(JdbcClient jdbcClient, Recorder recorder, ApplicationEventPublisher events) {
        this.jdbcClient = jdbcClient;
        this.recorder = recorder;
        this.events = events;
    }

    /** Asks for recordings of these card fronts, skipping those that already have one. */
    public void add(Long userId, Language language, List<String> fronts) {
        int added = jdbcClient.sql("""
                        insert into audio_requests (user_id, language_code, spoken_text)
                        select ?, wanted.language, wanted.text
                        from (
                            select cast(? as text) as language, spoken_text(front) as text, min(position) as position
                            from unnest(cast(? as text[])) with ordinality as fronts (front, position)
                            group by 2
                        ) wanted
                        where wanted.text ~ '[[:alpha:]]' and length(wanted.text) <= ? and not exists (
                            select 1 from audio_clips a
                            where a.language_code = wanted.language and a.spoken_text = wanted.text)
                        order by wanted.position
                        on conflict (user_id, language_code, spoken_text)
                            do update set recorded_at = null, claimed_at = null, failures = 0
                        """)
                .param(userId)
                .param(language.name())
                .param(fronts.toArray(String[]::new))
                .param(LONGEST_TEXT)
                .update();
        if (added > 0) {
            events.publishEvent(new Added());
        }
    }

    @TransactionalEventListener(Added.class)
    void start() {
        if (recorder.isReady()) {
            executor.execute(this::recordWaiting);
        }
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }

    void recordWaiting() {
        try {
            Optional<Request> next = claimNext();
            while (next.isPresent()) {
                if (!record(next.get())) {
                    return;
                }
                next = claimNext();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException e) {
            log.warn("Stopped recording cards until the next one is added: {}", e.toString());
        }
    }

    /** Returns false if recording should stop for now. */
    private boolean record(Request request) throws InterruptedException {
        if (!isWanted(request)) {
            jdbcClient.sql("delete from audio_requests where audio_request_id = ?").param(request.id()).update();
            return true;
        }
        try {
            if (recorder.record(request.language(), request.text())) {
                jdbcClient.sql("update audio_requests set recorded_at = now() where audio_request_id = ?")
                        .param(request.id())
                        .update();
            } else {
                release(request, 1);
            }
            return true;
        } catch (HttpClientErrorException.BadRequest | HttpClientErrorException.UnprocessableContent e) {
            release(request, 1);
            return true;
        } catch (IOException | RuntimeException e) {
            // A problem with the connection, the key or the allowance, not with this text.
            log.warn("Could not record a card: {}", e.toString());
            release(request, 0);
            return false;
        }
    }

    /**
     * Takes the next text, so that no other running copy of the app records it too. People who have had the least
     * recorded today go first, so a big import doesn't hold up everyone else.
     */
    private Optional<Request> claimNext() {
        return jdbcClient.sql("""
                        update audio_requests set claimed_at = now()
                        where audio_request_id = (
                            select r.audio_request_id
                            from audio_requests r
                            left join (
                                select user_id, sum(length(spoken_text)) as characters
                                from audio_requests
                                where recorded_at > now() - interval '1 day'
                                group by user_id
                            ) today on today.user_id = r.user_id
                            where r.recorded_at is null and r.failures < :maxFailures
                                and (r.claimed_at is null or r.claimed_at < now() - interval '10 minutes')
                                and coalesce(today.characters, 0) < :dailyLimit
                                and (
                                    select coalesce(sum(length(spoken_text)), 0) from audio_clips
                                    where created_at >= date_trunc('month', now())
                                ) < :monthlyLimit
                            order by coalesce(today.characters, 0), r.audio_request_id
                            limit 1
                            for update of r skip locked)
                        returning audio_request_id, user_id, language_code, spoken_text
                        """)
                .param("maxFailures", MAX_FAILURES)
                .param("dailyLimit", DAILY_LIMIT_PER_USER)
                .param("monthlyLimit", MONTHLY_LIMIT)
                .query((row, index) -> new Request(row.getLong(1), row.getLong(2), row.getString(3), row.getString(4)))
                .optional();
    }

    /** False if the card was changed or deleted while waiting, or someone else's card got the same recording. */
    private boolean isWanted(Request request) {
        return jdbcClient.sql("""
                        select exists (
                            select 1 from cards c join decks d using (deck_id)
                            where md5(spoken_text(c.front)) = md5(:text) and d.user_id = :userId
                                and d.language_code = :language)
                        and not exists (
                            select 1 from audio_clips where language_code = :language and spoken_text = :text)
                        """)
                .param("text", request.text())
                .param("userId", request.userId())
                .param("language", request.language())
                .query(Boolean.class)
                .single();
    }

    private void release(Request request, int failures) {
        jdbcClient.sql("""
                        update audio_requests set claimed_at = null, failures = failures + ?
                        where audio_request_id = ?
                        """)
                .param(failures)
                .param(request.id())
                .update();
    }

    /** Continues after a restart. Left out when the app was only started to run a script. */
    @Service
    @ConditionalOnBooleanProperty(name = "app.make-audio", havingValue = false, matchIfMissing = true)
    static class Resume {

        private final AudioRequests requests;

        Resume(AudioRequests requests) {
            this.requests = requests;
        }

        @EventListener(ApplicationReadyEvent.class)
        void resume() {
            requests.start();
        }
    }
}
