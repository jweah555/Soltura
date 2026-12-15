package com.soltura.backend.reader;

import java.util.List;

/** The deck is null until the first word is saved. */
public record ReaderWordsResponse(Long deckId, List<ReaderWordResponse> words) {
}
