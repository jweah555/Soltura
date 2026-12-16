package com.soltura.backend.review;

public record DeckCounts(Long deckId, long cardCount, long newCount, long dueCount, long newCardsLeftToday) {
}
