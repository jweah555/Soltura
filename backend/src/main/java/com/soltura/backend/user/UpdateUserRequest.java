package com.soltura.backend.user;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record UpdateUserRequest(@NotNull @Min(0) @Max(9999) Integer newCardsPerDay) {
}
