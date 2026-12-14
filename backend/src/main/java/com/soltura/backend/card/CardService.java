package com.soltura.backend.card;

import com.soltura.backend.audio.AudioRequests;
import com.soltura.backend.deck.Deck;
import com.soltura.backend.deck.DeckService;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
public class CardService {

    private final CardRepository cardRepository;
    private final DeckService deckService;
    private final EntityManager entityManager;
    private final AudioRequests audioRequests;

    public CardService(
            CardRepository cardRepository,
            DeckService deckService,
            EntityManager entityManager,
            AudioRequests audioRequests) {
        this.cardRepository = cardRepository;
        this.deckService = deckService;
        this.entityManager = entityManager;
        this.audioRequests = audioRequests;
    }

    @Transactional(readOnly = true)
    public Page<CardResponse> list(Long userId, Long deckId, String search, boolean oldestFirst, int page, int size) {
        Deck deck = deckService.findOwned(userId, deckId);
        Sort order = Sort.by(oldestFirst ? Sort.Direction.ASC : Sort.Direction.DESC, "id");
        Pageable pageable = PageRequest.of(page, size, order);
        Page<Card> cards = search.isBlank()
                ? cardRepository.findByDeckId(deck.getId(), pageable)
                : cardRepository.search(deck.getId(), "%" + search.strip().replaceAll("[!%_]", "!$0") + "%", pageable);
        return cards.map(CardResponse::from);
    }

    @Transactional(readOnly = true)
    public List<CardResponse> sample(Long userId, Long deckId, int size) {
        Deck deck = deckService.findOwned(userId, deckId);
        return cardRepository.findRandom(deck.getId(), Limit.of(size)).stream().map(CardResponse::from).toList();
    }

    @Transactional
    public CardResponse create(Long userId, Long deckId, CardRequest request) {
        Deck deck = deckService.findOwned(userId, deckId);
        Card card = new Card(deck, request.front().strip(), request.back().strip());
        return saved(userId, card);
    }

    @Transactional
    public CardResponse update(Long userId, Long cardId, CardRequest request) {
        Card card = findOwned(userId, cardId);
        card.setFront(request.front().strip());
        card.setBack(request.back().strip());
        return saved(userId, card);
    }

    @Transactional
    public void delete(Long userId, Long cardId) {
        cardRepository.delete(findOwned(userId, cardId));
    }

    @Transactional(readOnly = true)
    public List<CardResponse> flagged(Long userId) {
        return cardRepository.findByDeckUserIdAndFlaggedAtNotNullOrderByFlaggedAt(userId).stream()
                .map(CardResponse::from)
                .toList();
    }

    @Transactional
    public void setFlagged(Long userId, Long cardId, boolean flagged) {
        findOwned(userId, cardId).setFlaggedAt(flagged ? Instant.now() : null);
    }

    private CardResponse saved(Long userId, Card card) {
        cardRepository.saveAndFlush(card);
        entityManager.refresh(card);
        if (card.getAudioId() == null) {
            audioRequests.add(userId, card.getDeck().getLanguage(), List.of(card.getFront()));
        }
        return CardResponse.from(card);
    }

    private Card findOwned(Long userId, Long cardId) {
        return cardRepository.findByIdAndDeckUserId(cardId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Card not found"));
    }
}
