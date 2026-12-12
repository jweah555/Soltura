package com.soltura.backend.review;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ReviewControllerTests extends ApiTestBase {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void movesCardsThroughQueue() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int first = createCard(token, deckId);
        int second = createCard(token, deckId);

        queue(token, deckId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dueCount").value(0))
                .andExpect(jsonPath("$.newCount").value(2))
                .andExpect(jsonPath("$.cards[0].id").value(first));

        review(token, second, "GOOD")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("LEARNING"))
                .andExpect(jsonPath("$.reps").value(1));
        queue(token, deckId)
                .andExpect(jsonPath("$.newCount").value(1))
                .andExpect(jsonPath("$.cards.length()").value(1));

        makeDue(second);
        queue(token, deckId)
                .andExpect(jsonPath("$.dueCount").value(1))
                .andExpect(jsonPath("$.cards[0].id").value(second))
                .andExpect(jsonPath("$.cards[1].id").value(first));
        review(token, second, "GOOD")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("REVIEW"))
                .andExpect(jsonPath("$.reps").value(2));
    }

    @Test
    void rejectsReviewBeforeCardIsDue() throws Exception {
        String token = newUserToken();
        int cardId = createCard(token, createDeck(token));
        review(token, cardId, "EASY").andExpect(status().isOk());
        review(token, cardId, "EASY").andExpect(status().isConflict());
        assertEquals(1, jdbcTemplate.queryForObject(
                "select count(*) from review_logs where card_id = ?", Integer.class, cardId));
    }

    @Test
    void keepsReviewHistoryWhenCardIsDeleted() throws Exception {
        String token = newUserToken();
        int cardId = createCard(token, createDeck(token));
        review(token, cardId, "GOOD").andExpect(status().isOk());
        Long logId = jdbcTemplate.queryForObject(
                "select review_log_id from review_logs where card_id = ?", Long.class, cardId);

        send(DELETE, "/api/cards/" + cardId, token, null).andExpect(status().isNoContent());
        review(token, cardId, "GOOD").andExpect(status().isNotFound());

        assertEquals(1, jdbcTemplate.queryForObject(
                "select count(*) from review_logs where review_log_id = ? and card_id is null",
                Integer.class, logId));
        assertEquals(0, jdbcTemplate.queryForObject(
                "select count(*) from card_progress where card_id = ?", Integer.class, cardId));
    }

    @Test
    void hidesReviewsFromOtherUsersAndRejectsInvalidInput() throws Exception {
        String owner = newUserToken();
        int deckId = createDeck(owner);
        int cardId = createCard(owner, deckId);
        String other = newUserToken();
        queue(other, deckId).andExpect(status().isNotFound());
        review(other, cardId, "GOOD").andExpect(status().isNotFound());
        review(owner, cardId, "PERFECT").andExpect(status().isBadRequest());
        send(POST, "/api/cards/" + cardId + "/reviews", owner, "{}").andExpect(status().isBadRequest());
    }

    @Test
    void limitsNewCardsPerDay() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int first = createCard(token, deckId);
        createCard(token, deckId);
        createCard(token, deckId);
        send(GET, "/api/users/me", token, null).andExpect(jsonPath("$.newCardsPerDay").value(20));
        send(PUT, "/api/users/me", token, "{\"newCardsPerDay\": 2}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.newCardsPerDay").value(2));
        send(PUT, "/api/users/me", token, "{\"newCardsPerDay\": -1}").andExpect(status().isBadRequest());

        queue(token, deckId)
                .andExpect(jsonPath("$.newCount").value(2))
                .andExpect(jsonPath("$.cards.length()").value(2));
        review(token, first, "GOOD").andExpect(status().isOk());
        queue(token, deckId).andExpect(jsonPath("$.newCount").value(1));
        send(GET, "/api/progress", token, null).andExpect(jsonPath("$.newCardsLeftToday").value(1));

        send(PUT, "/api/users/me", token, "{\"newCardsPerDay\": 1}").andExpect(status().isOk());
        makeDue(first);
        queue(token, deckId)
                .andExpect(jsonPath("$.dueCount").value(1))
                .andExpect(jsonPath("$.newCount").value(0))
                .andExpect(jsonPath("$.cards.length()").value(1));

        jdbcTemplate.update("update card_progress set started_at = now() - interval '2 days' where card_id = ?", first);
        queue(token, deckId).andExpect(jsonPath("$.newCount").value(1));
    }

    @Test
    void reportsProgress() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int reviewed = createCard(token, deckId);
        createCard(token, deckId);
        review(token, reviewed, "GOOD").andExpect(status().isOk());
        makeDue(reviewed);
        jdbcTemplate.update(
                "update review_logs set reviewed_at = now() - interval '1 day' where card_id = ?", reviewed);
        review(token, reviewed, "GOOD").andExpect(status().isOk());
        makeDue(reviewed);

        send(GET, "/api/progress?zone=America/New_York", token, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.streakDays").value(2))
                .andExpect(jsonPath("$.week.length()").value(7))
                .andExpect(jsonPath("$.week[5].reviews").value(1))
                .andExpect(jsonPath("$.week[6].reviews").value(1))
                .andExpect(jsonPath("$.decks[0].deckId").value(deckId))
                .andExpect(jsonPath("$.decks[0].cardCount").value(2))
                .andExpect(jsonPath("$.decks[0].newCount").value(1))
                .andExpect(jsonPath("$.decks[0].dueCount").value(1));
        send(GET, "/api/progress", newUserToken(), null)
                .andExpect(jsonPath("$.streakDays").value(0))
                .andExpect(jsonPath("$.decks.length()").value(0));
        send(GET, "/api/progress?zone=Nowhere", token, null).andExpect(status().isBadRequest());
    }

    private ResultActions queue(String token, int deckId) throws Exception {
        return send(GET, "/api/decks/" + deckId + "/review-queue", token, null);
    }

    private ResultActions review(String token, int cardId, String rating) throws Exception {
        return send(POST, "/api/cards/" + cardId + "/reviews", token,
                "{\"rating\": \"%s\", \"durationMs\": 1500}".formatted(rating));
    }

    private void makeDue(int cardId) {
        entityManager.flush();
        jdbcTemplate.update(
                "update card_progress set due_at = now() - interval '1 minute' where card_id = ?", cardId);
    }

    private int createDeck(String token) throws Exception {
        return idOf(send(POST, "/api/decks", token, "{\"language\": \"FR\", \"name\": \"French\"}"));
    }

    private int createCard(String token, int deckId) throws Exception {
        return idOf(send(POST, "/api/decks/" + deckId + "/cards", token,
                "{\"front\": \"bonjour\", \"back\": \"hello\"}"));
    }
}
