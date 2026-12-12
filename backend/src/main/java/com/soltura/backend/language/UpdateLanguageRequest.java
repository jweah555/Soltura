package com.soltura.backend.language;

import jakarta.validation.constraints.NotNull;

public record UpdateLanguageRequest(@NotNull Level level) {
}
