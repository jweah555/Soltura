package com.soltura.backend.reader;

public record ReaderWordResponse(
        Long id, String word, String meaning, String sentence, String story, Status status, Long cardId, Long audioId) {

    public enum Status {
        LEARNING, KNOWN
    }
}
