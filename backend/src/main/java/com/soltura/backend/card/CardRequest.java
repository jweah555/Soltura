package com.soltura.backend.card;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CardRequest(
        @NotBlank @Size(max = 2000) String front,
        @NotBlank @Size(max = 2000) String back) {
}
