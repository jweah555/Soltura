package com.soltura.backend.card;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface CardRepository extends JpaRepository<Card, Long> {

    Page<Card> findByDeckId(Long deckId, Pageable pageable);

    @Query("""
            select c from Card c
            where c.deck.id = :deckId
            and (function('unaccent' as String, lower(c.front)) like function('unaccent' as String, lower(:pattern)) escape '!'
                or function('unaccent' as String, lower(c.back)) like function('unaccent' as String, lower(:pattern)) escape '!')
            """)
    Page<Card> search(Long deckId, String pattern, Pageable pageable);

    @Query("select c from Card c where c.deck.id = :deckId order by function('random')")
    List<Card> findRandom(Long deckId, Limit limit);

    List<Card> findByDeckUserIdAndFlaggedAtNotNullOrderByFlaggedAt(Long userId);

    Optional<Card> findByIdAndDeckUserId(Long id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Card c where c.id = :id and c.deck.user.id = :userId")
    Optional<Card> findOwnedForUpdate(Long id, Long userId);
}
