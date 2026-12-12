package com.soltura.backend.review;

import io.github.openspacedrepetition.Rating;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import java.time.Instant;

public record OfflineReview(
        @NotNull Long cardId,
        @NotNull Rating rating,
        @PositiveOrZero Integer durationMs,
        @NotNull Instant reviewedAt) {
}
