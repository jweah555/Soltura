package com.soltura.backend.review;

import io.github.openspacedrepetition.Rating;
import io.github.openspacedrepetition.State;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static io.github.openspacedrepetition.Rating.AGAIN;
import static io.github.openspacedrepetition.Rating.EASY;
import static io.github.openspacedrepetition.Rating.GOOD;
import static io.github.openspacedrepetition.Rating.HARD;
import static org.junit.jupiter.api.Assertions.assertEquals;

class FsrsSchedulerTests {

    @Test
    void producesExpectedFsrs6Schedule() {
        FsrsScheduler scheduler = new FsrsScheduler(false);
        CardProgress progress = new CardProgress(null, null);
        Instant now = Instant.parse("2026-01-01T12:00:00Z");
        List<Duration> intervals = new ArrayList<>();

        for (Rating rating : List.of(
                GOOD, GOOD, GOOD, GOOD, GOOD, GOOD, AGAIN, AGAIN, GOOD, GOOD, GOOD, HARD, EASY)) {
            scheduler.review(progress, rating, now);
            intervals.add(Duration.between(now, progress.getDueAt()));
            now = progress.getDueAt();
        }

        assertEquals(List.of(
                Duration.ofMinutes(10), Duration.ofDays(2), Duration.ofDays(11), Duration.ofDays(46),
                Duration.ofDays(163), Duration.ofDays(497), Duration.ofMinutes(10), Duration.ofMinutes(10),
                Duration.ofDays(2), Duration.ofDays(4), Duration.ofDays(7), Duration.ofDays(10),
                Duration.ofDays(21)), intervals);
        assertEquals(21.31177134020191, progress.getStability(), 1e-6);
        assertEquals(9.192073594378257, progress.getDifficulty(), 1e-6);
        assertEquals(State.REVIEW, progress.getState());
        assertEquals(13, progress.getReps());
        assertEquals(1, progress.getLapses());
    }
}
