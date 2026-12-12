package com.soltura.backend.review;

import io.github.openspacedrepetition.Card;
import io.github.openspacedrepetition.Rating;
import io.github.openspacedrepetition.Scheduler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;
import java.util.SplittableRandom;

@Component
public class FsrsScheduler {

    private static final double[] PARAMETERS = {
            0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
            1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542
    };

    private final boolean enableFuzzing;

    @Autowired
    public FsrsScheduler() {
        this(true);
    }

    FsrsScheduler(boolean enableFuzzing) {
        this.enableFuzzing = enableFuzzing;
    }

    public void review(CardProgress progress, Rating rating, Instant now) {
        Card next = schedule(progress, rating, now);
        progress.recordReview(
                next.getState(), next.getStep(), next.getStability(), next.getDifficulty(), next.getDue(), now);
    }

    public Map<Rating, Long> previewSeconds(CardProgress progress, Instant now) {
        Map<Rating, Long> seconds = new EnumMap<>(Rating.class);
        for (Rating rating : Rating.values()) {
            seconds.put(rating, Duration.between(now, schedule(progress, rating, now).getDue()).toSeconds());
        }
        return seconds;
    }

    private Card schedule(CardProgress progress, Rating rating, Instant now) {
        Card current = Card.builder()
                .cardId(0)
                .state(progress.getState())
                .step(progress.getStep())
                .stability(progress.getStability())
                .difficulty(progress.getDifficulty())
                .due(progress.getDueAt())
                .lastReview(progress.getLastReviewedAt())
                .build();
        return schedulerFor(progress).reviewCard(current, rating, now).card();
    }

    private Scheduler schedulerFor(CardProgress progress) {
        return Scheduler.builder()
                .parameters(PARAMETERS)
                .enableFuzzing(enableFuzzing)
                .randomSeedNumber(enableFuzzing ? fuzzSeed(progress) : 0)
                .build();
    }

    private static int fuzzSeed(CardProgress progress) {
        return new SplittableRandom(progress.getCard().getId() * 1_000_003 + progress.getReps()).nextInt();
    }
}
