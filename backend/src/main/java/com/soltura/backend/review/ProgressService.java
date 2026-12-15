package com.soltura.backend.review;

import com.soltura.backend.common.TimeZones;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Service
public class ProgressService {

    private static final int WEEK_DAYS = 7;

    private final ReviewLogRepository reviewLogRepository;
    private final CardProgressRepository cardProgressRepository;
    private final NewCardLimit newCardLimit;

    public ProgressService(
            ReviewLogRepository reviewLogRepository,
            CardProgressRepository cardProgressRepository,
            NewCardLimit newCardLimit) {
        this.reviewLogRepository = reviewLogRepository;
        this.cardProgressRepository = cardProgressRepository;
        this.newCardLimit = newCardLimit;
    }

    @Transactional(readOnly = true)
    public ProgressResponse progress(Long userId, String zone) {
        ZoneId zoneId = TimeZones.parse(zone);
        Instant now = Instant.now();
        LocalDate today = LocalDate.ofInstant(now, zoneId);
        Map<LocalDate, Long> reviewsByDay = reviewLogRepository.countByDay(userId, zone).stream()
                .collect(Collectors.toMap(row -> LocalDate.parse(row.getDay()), ReviewLogRepository.DayCount::getReviews));
        List<DailyReviews> week = IntStream.range(0, WEEK_DAYS)
                .mapToObj(day -> today.minusDays(WEEK_DAYS - 1 - day))
                .map(date -> new DailyReviews(date, reviewsByDay.getOrDefault(date, 0L)))
                .toList();
        return new ProgressResponse(
                streak(reviewsByDay, today),
                week,
                cardProgressRepository.countByDeck(
                        userId,
                        now,
                        now.plus(CardProgress.LEARN_AHEAD),
                        newCardLimit.perDay(userId),
                        NewCardLimit.startOfDay(zoneId, now)));
    }

    static int streak(Map<LocalDate, Long> reviewsByDay, LocalDate today) {
        LocalDate day = reviewsByDay.containsKey(today) ? today : today.minusDays(1);
        int days = 0;
        while (reviewsByDay.containsKey(day)) {
            days++;
            day = day.minusDays(1);
        }
        return days;
    }
}
