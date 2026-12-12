package com.soltura.backend.review;

import java.util.List;

public record ProgressResponse(
        int streakDays, int newCardsLeftToday, List<DailyReviews> week, List<DeckCounts> decks) {
}
