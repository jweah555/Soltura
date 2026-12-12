package com.soltura.backend.suggestion;

import com.soltura.backend.language.Language;

public record SuggestedDeckResponse(
        Long id, Language language, String name, String description, int cardCount, Long deckId) {
}
