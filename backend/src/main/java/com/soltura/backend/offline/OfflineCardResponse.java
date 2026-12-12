package com.soltura.backend.offline;

import java.time.Instant;

public record OfflineCardResponse(Long id, String front, String back, Progress progress) {

    public record Progress(
            String state, Integer step, double stability, double difficulty,
            Instant dueAt, Instant lastReviewedAt, int reps) {
    }
}
