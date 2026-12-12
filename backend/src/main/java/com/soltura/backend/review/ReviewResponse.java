package com.soltura.backend.review;

import io.github.openspacedrepetition.State;

import java.time.Instant;

public record ReviewResponse(Long cardId, State state, Instant dueAt, int reps, int lapses) {

    public static ReviewResponse from(CardProgress progress) {
        return new ReviewResponse(
                progress.getCard().getId(),
                progress.getState(),
                progress.getDueAt(),
                progress.getReps(),
                progress.getLapses());
    }
}
