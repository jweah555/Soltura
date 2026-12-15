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

    public int remaining(Long userId, Long deckId, ZoneId zone, Instant now) {
        long startedToday = cardProgressRepository.countStarted(userId, deckId, startOfDay(zone, now));
        return (int) Math.max(0, perDay(userId) - startedToday);
    }

    public int perDay(Long userId) {
        return userRepository.findById(userId).map(User::getNewCardsPerDay).orElse(0);
    }

    public static Instant startOfDay(ZoneId zone, Instant now) {
        return LocalDate.ofInstant(now, zone).atStartOfDay(zone).toInstant();
    }
}
