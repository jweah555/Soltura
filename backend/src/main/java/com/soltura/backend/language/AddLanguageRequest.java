package com.soltura.backend.language;

import jakarta.validation.constraints.NotNull;

public record AddLanguageRequest(@NotNull Language language, @NotNull Level level) {
}
