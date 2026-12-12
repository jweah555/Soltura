package com.soltura.backend.review;

import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

@Component
public class NewCardLimit {

    private final UserRepository userRepository;
    private final CardProgressRepository cardProgressRepository;

    public NewCardLimit(UserRepository userRepository, CardProgressRepository cardProgressRepository) {
        this.userRepository = userRepository;
        this.cardProgressRepository = cardProgressRepository;
    }

    public int remaining(Long userId, ZoneId zone, Instant now) {
        int perDay = userRepository.findById(userId).map(User::getNewCardsPerDay).orElse(0);
        Instant startOfDay = LocalDate.ofInstant(now, zone).atStartOfDay(zone).toInstant();
        long startedToday = cardProgressRepository.countByUserIdAndStartedAtGreaterThanEqual(userId, startOfDay);
        return (int) Math.max(0, perDay - startedToday);
    }
}
