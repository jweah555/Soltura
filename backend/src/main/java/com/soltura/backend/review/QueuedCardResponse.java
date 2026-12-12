package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import io.github.openspacedrepetition.Rating;

import java.util.Map;

public record QueuedCardResponse(
        Long id, Long deckId, String front, String back, int reps, Map<Rating, Long> intervalSeconds) {

    public static QueuedCardResponse from(CardProgress progress, Map<Rating, Long> intervalSeconds) {
        Card card = progress.getCard();
        return new QueuedCardResponse(
                card.getId(),
                card.getDeck().getId(),
                card.getFront(),
                card.getBack(),
                progress.getReps(),
                intervalSeconds);
    }
}
