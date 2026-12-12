package com.soltura.backend.review;

import com.soltura.backend.card.Card;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface CardProgressRepository extends JpaRepository<CardProgress, Long> {

    Optional<CardProgress> findByUserIdAndCardId(Long userId, Long cardId);

    long countByUserIdAndStartedAtGreaterThanEqual(Long userId, Instant startedAt);

    @Query("""
            select p.card from CardProgress p
            where p.user.id = :userId and p.card.deck.id = :deckId and p.dueAt <= :now
            order by p.dueAt, p.id
            """)
    List<Card> findDueCards(Long userId, Long deckId, Instant now, Limit limit);

    @Query("""
            select count(p) from CardProgress p
            where p.user.id = :userId and p.card.deck.id = :deckId and p.dueAt <= :now
            """)
    long countDueCards(Long userId, Long deckId, Instant now);

    @Query("""
            select c from Card c
            where c.deck.id = :deckId
            and not exists (select 1 from CardProgress p where p.card = c and p.user.id = :userId)
            order by c.id
            """)
    List<Card> findNewCards(Long userId, Long deckId, Limit limit);

    @Query("""
            select count(c) from Card c
            where c.deck.id = :deckId
            and not exists (select 1 from CardProgress p where p.card = c and p.user.id = :userId)
            """)
    long countNewCards(Long userId, Long deckId);

    @Query("""
            select new com.soltura.backend.review.DeckCounts(
                c.deck.id,
                count(c),
                count(c) - count(p),
                count(case when p.dueAt <= :now then 1 end))
            from Card c
            left join CardProgress p on p.card = c and p.user.id = :userId
            where c.deck.user.id = :userId
            group by c.deck.id
            """)
    List<DeckCounts> countByDeck(Long userId, Instant now);
}
