package com.soltura.backend.review;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ProgressServiceTests {

    private static final LocalDate TODAY = LocalDate.of(2026, 3, 2);

    @Test
    void countsConsecutiveDaysUpToToday() {
        assertEquals(3, streak(0, 1, 2, 4));
        assertEquals(1, streak(0));
    }

    @Test
    void keepsStreakUntilTodayIsOver() {
        assertEquals(2, streak(1, 2));
        assertEquals(0, streak(2, 3));
        assertEquals(0, streak());
    }

    private int streak(long... daysAgo) {
        Map<LocalDate, Long> reviews = Arrays.stream(daysAgo).boxed()
                .collect(Collectors.toMap(TODAY::minusDays, days -> 1L));
        return ProgressService.streak(reviews, TODAY);
    }
}
