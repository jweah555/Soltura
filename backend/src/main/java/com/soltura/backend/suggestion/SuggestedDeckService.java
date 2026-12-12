package com.soltura.backend.suggestion;

import com.soltura.backend.language.Language;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class SuggestedDeckService {

    private final JdbcClient jdbcClient;

    public SuggestedDeckService(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public List<SuggestedDeckResponse> list(Long userId) {
        return jdbcClient.sql("""
                        select s.suggested_deck_id, s.language_code, s.name, s.description, d.deck_id,
                            (select count(*) from suggested_cards c
                             where c.suggested_deck_id = s.suggested_deck_id) as card_count
                        from suggested_decks s
                        left join decks d on d.suggested_deck_id = s.suggested_deck_id and d.user_id = ?
                        order by s.suggested_deck_id
                        """)
                .param(userId)
                .query((row, index) -> new SuggestedDeckResponse(
                        row.getLong("suggested_deck_id"),
                        Language.valueOf(row.getString("language_code")),
                        row.getString("name"),
                        row.getString("description"),
                        row.getInt("card_count"),
                        row.getObject("deck_id", Long.class)))
                .list();
    }

    @Transactional
    public AddedDeckResponse add(Long userId, Long suggestedDeckId) {
        Optional<Long> created = jdbcClient.sql("""
                        insert into decks (user_id, language_code, name, suggested_deck_id)
                        select ?, language_code, name, suggested_deck_id
                        from suggested_decks
                        where suggested_deck_id = ?
                        on conflict (user_id, suggested_deck_id) where suggested_deck_id is not null do nothing
                        returning deck_id
                        """)
                .param(userId)
                .param(suggestedDeckId)
                .query(Long.class)
                .optional();
        if (created.isEmpty()) {
            return new AddedDeckResponse(findAdded(userId, suggestedDeckId));
        }
        jdbcClient.sql("""
                        insert into cards (deck_id, front, back)
                        select ?, front, back
                        from suggested_cards
                        where suggested_deck_id = ?
                        order by position
                        """)
                .param(created.get())
                .param(suggestedDeckId)
                .update();
        return new AddedDeckResponse(created.get());
    }

    private Long findAdded(Long userId, Long suggestedDeckId) {
        return jdbcClient.sql("select deck_id from decks where user_id = ? and suggested_deck_id = ?")
                .param(userId)
                .param(suggestedDeckId)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Suggested deck not found"));
    }
}
