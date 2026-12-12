package com.soltura.backend.offline;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record StartCheckoutRequest(@NotNull UUID id, @NotBlank @Size(max = 60) String deviceName) {
}
