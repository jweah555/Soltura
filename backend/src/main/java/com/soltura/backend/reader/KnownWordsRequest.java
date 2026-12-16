package com.soltura.backend.reader;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record KnownWordsRequest(@NotEmpty @Size(max = 2000) List<@Valid ReaderWordRequest> words) {
}
