package com.soltura.backend.review;

import java.time.LocalDate;

public record DailyReviews(LocalDate date, long reviews) {
}
