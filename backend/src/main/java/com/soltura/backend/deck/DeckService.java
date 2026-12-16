package com.soltura.backend.deck;

import com.soltura.backend.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class DeckService {

    private final DeckRepository deckRepository;
    private final UserRepository userRepository;

    public DeckService(DeckRepository deckRepository, UserRepository userRepository) {
        this.deckRepository = deckRepository;
        this.userRepository = userRepository;
    }

    public List<DeckResponse> list(Long userId) {
        return deckRepository.findByUserIdAndReaderFalseOrderById(userId).stream()
                .map(DeckResponse::from)
                .toList();
    }

    @Transactional
    public DeckResponse create(Long userId, CreateDeckRequest request) {
        Deck deck = new Deck(userRepository.getReferenceById(userId), request.language(), request.name().strip());
        return DeckResponse.from(deckRepository.save(deck));
    }

    @Transactional
    public DeckResponse rename(Long userId, Long deckId, RenameDeckRequest request) {
        Deck deck = findOwned(userId, deckId);
        deck.setName(request.name().strip());
        return DeckResponse.from(deck);
    }

    @Transactional
    public void delete(Long userId, Long deckId) {
        deckRepository.delete(findOwned(userId, deckId));
    }

    public Deck findOwned(Long userId, Long deckId) {
        return deckRepository.findByIdAndUserId(deckId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Deck not found"));
    }
}
