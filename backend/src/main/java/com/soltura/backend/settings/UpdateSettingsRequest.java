package com.soltura.backend.settings;

import jakarta.validation.constraints.NotNull;

public record UpdateSettingsRequest(@NotNull Boolean signupsEnabled) {
}
