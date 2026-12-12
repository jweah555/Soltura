package com.soltura.backend.card;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class CardImportService {

    private final JdbcClient jdbcClient;

    public CardImportService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Transactional
    public ImportCardsResponse importCards(Long userId, Long deckId, ImportCardsRequest request) {
        lockOwnedDeck(userId, deckId);
        List<CardRequest> cards = request.cards().stream()
                .map(card -> new CardRequest(card.front().strip(), card.back().strip()))
                .distinct()
                .toList();
        int added = jdbcClient.sql("""
                        insert into cards (deck_id, front, back)
                        select ?, imported.front, imported.back
                        from unnest(cast(? as text[]), cast(? as text[]))
                            with ordinality as imported (front, back, position)
                        where not exists (
                            select 1 from cards c
                            where c.deck_id = ? and c.front = imported.front and c.back = imported.back)
                        order by imported.position
                        """)
                .param(deckId)
                .param(cards.stream().map(CardRequest::front).toArray(String[]::new))
                .param(cards.stream().map(CardRequest::back).toArray(String[]::new))
                .param(deckId)
                .update();
        return new ImportCardsResponse(added, request.cards().size() - added);
    }

    private void lockOwnedDeck(Long userId, Long deckId) {
        jdbcClient.sql("select deck_id from decks where deck_id = ? and user_id = ? for no key update")
                .param(deckId)
                .param(userId)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Deck not found"));
    }
}
