package com.soltura.backend.card;

import java.time.Instant;

public record CardResponse(
        Long id, Long deckId, String front, String back, Long audioId, Long sentenceAudioId, Instant createdAt) {

    public static CardResponse from(Card card) {
        return new CardResponse(
                card.getId(),
                card.getDeck().getId(),
                card.getFront(),
                card.getBack(),
                card.getAudioId(),
                card.getSentenceAudioId(),
                card.getCreatedAt());
    }
}
