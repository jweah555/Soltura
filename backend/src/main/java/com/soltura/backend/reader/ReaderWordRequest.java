package com.soltura.backend.reader;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** A word, what it means in this sentence, and the story the sentence is from. */
public record ReaderWordRequest(
        @NotBlank @Size(max = 100) String word,
        @NotBlank @Size(max = 200) String meaning,
        @NotBlank @Size(max = 1000) String sentence,
        @NotBlank @Size(max = 100) String story) {
}
