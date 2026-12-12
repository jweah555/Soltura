package com.soltura.backend.offline;

import com.soltura.backend.review.OfflineReview;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record FinishCheckoutRequest(@NotNull @Size(max = 20000) List<@NotNull @Valid OfflineReview> reviews) {
}
