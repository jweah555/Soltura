package com.soltura.backend.deck;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeckRepository extends JpaRepository<Deck, Long> {

    List<Deck> findByUserIdAndReaderFalseOrderById(Long userId);

    Optional<Deck> findByIdAndUserId(Long id, Long userId);
}
