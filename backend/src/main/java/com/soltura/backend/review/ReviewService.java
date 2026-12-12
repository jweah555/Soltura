package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import com.soltura.backend.card.CardRepository;
import com.soltura.backend.card.CardResponse;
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

    public ReviewService(
            CardProgressRepository cardProgressRepository,
            ReviewLogRepository reviewLogRepository,
            CardRepository cardRepository,
            UserRepository userRepository,
            DeckService deckService,
            FsrsScheduler fsrsScheduler) {
        this.cardProgressRepository = cardProgressRepository;
        this.reviewLogRepository = reviewLogRepository;
        this.cardRepository = cardRepository;
        this.userRepository = userRepository;
        this.deckService = deckService;
        this.fsrsScheduler = fsrsScheduler;
    }

    @Transactional(readOnly = true)
    public ReviewQueueResponse queue(Long userId, Long deckId, int limit) {
        deckService.findOwned(userId, deckId);
        Instant now = Instant.now();
        List<Card> cards = new ArrayList<>(
                cardProgressRepository.findDueCards(userId, deckId, now, Limit.of(limit)));
        if (cards.size() < limit) {
            cards.addAll(cardProgressRepository.findNewCards(userId, deckId, Limit.of(limit - cards.size())));
        }
        return new ReviewQueueResponse(
                cardProgressRepository.countDueCards(userId, deckId, now),
                cardProgressRepository.countNewCards(userId, deckId),
                cards.stream().map(CardResponse::from).toList());
    }

    @Transactional
    public ReviewResponse review(Long userId, Long cardId, ReviewRequest request) {
        Card card = cardRepository.findOwnedForUpdate(cardId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Card not found"));
        User user = userRepository.getReferenceById(userId);
        CardProgress progress = cardProgressRepository.findByUserIdAndCardId(userId, cardId)
                .orElseGet(() -> new CardProgress(user, card));
        Instant now = Instant.now();
        if (!progress.isDue(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Card is not due yet");
        }
        fsrsScheduler.review(progress, request.rating(), now);
        cardProgressRepository.save(progress);
        reviewLogRepository.save(new ReviewLog(user, card, request.rating(), request.durationMs(), now));
        return ReviewResponse.from(progress);
    }
}
