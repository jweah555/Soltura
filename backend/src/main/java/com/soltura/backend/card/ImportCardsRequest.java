package com.soltura.backend.card;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ImportCardsRequest(@NotEmpty @Size(max = 1000) List<@NotNull @Valid CardRequest> cards) {
}
