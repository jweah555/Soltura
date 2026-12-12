package com.soltura.backend.deck;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RenameDeckRequest(@NotBlank @Size(max = 100) String name) {
}
