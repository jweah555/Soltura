package com.soltura.backend.deck;

import com.soltura.backend.language.Language;

import java.time.Instant;

public record DeckResponse(Long id, Language language, String name, Instant createdAt) {

    public static DeckResponse from(Deck deck) {
        return new DeckResponse(deck.getId(), deck.getLanguage(), deck.getName(), deck.getCreatedAt());
    }
}
