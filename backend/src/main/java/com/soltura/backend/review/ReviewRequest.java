package com.soltura.backend.review;

import io.github.openspacedrepetition.Rating;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ReviewRequest(
        @NotNull Rating rating,
        @NotNull @PositiveOrZero Integer reps,
        @PositiveOrZero Integer durationMs) {
}
