package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import com.soltura.backend.card.CardRepository;
import com.soltura.backend.common.TimeZones;
import com.soltura.backend.deck.DeckService;
import com.soltura.backend.user.User;
import com.soltura.backend.user.UserRepository;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class ReviewService {

    private final CardProgressRepository cardProgressRepository;
    private final ReviewLogRepository reviewLogRepository;
    private final CardRepository cardRepository;
    private final UserRepository userRepository;
    private final DeckService deckService;
    private final FsrsScheduler fsrsScheduler;
    private final NewCardLimit newCardLimit;

    public ReviewService(
            CardProgressRepository cardProgressRepository,
            ReviewLogRepository reviewLogRepository,
            CardRepository cardRepository,
            UserRepository userRepository,
            DeckService deckService,
            FsrsScheduler fsrsScheduler,
            NewCardLimit newCardLimit) {
        this.cardProgressRepository = cardProgressRepository;
        this.reviewLogRepository = reviewLogRepository;
        this.cardRepository = cardRepository;
        this.userRepository = userRepository;
        this.deckService = deckService;
        this.fsrsScheduler = fsrsScheduler;
        this.newCardLimit = newCardLimit;
    }

    @Transactional(readOnly = true)
    public ReviewQueueResponse queue(Long userId, Long deckId, int limit, String zone) {
        deckService.findOwned(userId, deckId);
        Instant now = Instant.now();
        Instant soon = now.plus(CardProgress.LEARN_AHEAD);
        int newCardsLeft = newCardLimit.remaining(userId, TimeZones.parse(zone), now);
        List<CardProgress> cards = new ArrayList<>(
                cardProgressRepository.findDue(userId, deckId, now, Limit.of(limit)));
        int newCards = Math.min(limit - cards.size(), newCardsLeft);
        if (newCards > 0) {
            User user = userRepository.getReferenceById(userId);
            cardProgressRepository.findNewCards(userId, deckId, Limit.of(newCards))
                    .forEach(card -> cards.add(new CardProgress(user, card)));
        }
        if (cards.isEmpty()) {
            cards.addAll(cardProgressRepository.findLearning(userId, deckId, soon, Limit.of(limit)));
        }
        return new ReviewQueueResponse(
                cardProgressRepository.countDueCards(userId, deckId, now, soon),
                Math.min(cardProgressRepository.countNewCards(userId, deckId), newCardsLeft),
                cards.stream()
                        .map(progress -> QueuedCardResponse.from(
                                progress, fsrsScheduler.previewSeconds(progress, now)))
                        .toList());
    }

    @Transactional
    public ReviewResponse review(Long userId, Long cardId, ReviewRequest request) {
        Card card = cardRepository.findOwnedForUpdate(cardId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Card not found"));
        User user = userRepository.getReferenceById(userId);
        CardProgress progress = cardProgressRepository.findByUserIdAndCardId(userId, cardId)
                .orElseGet(() -> new CardProgress(user, card));
        Instant now = Instant.now();
        if (progress.getReps() != request.reps()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Card was already reviewed");
        }
        if (!progress.isDue(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Card is not due yet");
        }
        ReviewLog log = new ReviewLog(progress, request.rating(), request.durationMs(), now);
        fsrsScheduler.review(progress, request.rating(), now);
        cardProgressRepository.save(progress);
        reviewLogRepository.save(log);
        return ReviewResponse.from(log, progress);
    }

    @Transactional
    public void undo(Long userId, Long reviewId) {
        Card card = reviewLogRepository.findByIdAndUserId(reviewId, userId)
                .map(ReviewLog::getCard)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        cardRepository.findOwnedForUpdate(card.getId(), userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Card not found"));
        ReviewLog log = reviewLogRepository.findFirstByUserIdAndCardIdOrderByIdDesc(userId, card.getId())
                .filter(latest -> latest.getId().equals(reviewId))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "Only a card's latest review can be undone"));
        CardProgress progress = cardProgressRepository.findByUserIdAndCardId(userId, card.getId()).orElseThrow();
        if (progress.getReps() == 1) {
            cardProgressRepository.delete(progress);
        } else if (log.getPreviousState() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This review is too old to undo");
        } else {
            progress.undo(log);
        }
        reviewLogRepository.delete(log);
    }
}
