package com.soltura.backend.review;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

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
    void bringsLearningCardsBackWhenNothingElseIsLeft() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int first = createCard(token, deckId);
        int second = createCard(token, deckId);
        review(token, first, "AGAIN").andExpect(status().isOk());
        queue(token, deckId)
                .andExpect(jsonPath("$.dueCount").value(1))
                .andExpect(jsonPath("$.cards.length()").value(1))
                .andExpect(jsonPath("$.cards[0].id").value(second));
        review(token, second, "EASY").andExpect(status().isOk());

        queue(token, deckId)
                .andExpect(jsonPath("$.dueCount").value(1))
                .andExpect(jsonPath("$.cards.length()").value(1))
                .andExpect(jsonPath("$.cards[0].id").value(first))
                .andExpect(jsonPath("$.cards[0].reps").value(1));
        send(GET, "/api/progress", token, null).andExpect(jsonPath("$.decks[0].dueCount").value(1));
        send(POST, "/api/cards/" + first + "/reviews", token, "{\"rating\": \"GOOD\", \"reps\": 0}")
                .andExpect(status().isConflict());
        review(token, first, "EASY").andExpect(status().isOk());
        queue(token, deckId).andExpect(jsonPath("$.cards.length()").value(0));
    }

    @Test
    void previewsTheIntervalEachRatingGives() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int cardId = createCard(token, deckId);
        queue(token, deckId)
                .andExpect(jsonPath("$.cards[0].intervalSeconds.AGAIN").value(60))
                .andExpect(jsonPath("$.cards[0].intervalSeconds.GOOD").value(600));
        review(token, cardId, "EASY").andExpect(status().isOk());

        for (String rating : List.of("EASY", "GOOD", "HARD", "EASY", "GOOD")) {
            entityManager.flush();
            jdbcTemplate.update("""
                    update card_progress
                    set last_reviewed_at = last_reviewed_at - (due_at - now()) - interval '1 hour',
                        due_at = now() - interval '1 hour'
                    where card_id = ?
                    """, cardId);
            entityManager.clear();
            int expected = JsonPath.read(
                    queue(token, deckId).andReturn().getResponse().getContentAsString(),
                    "$.cards[0].intervalSeconds." + rating);
            review(token, cardId, rating).andExpect(status().isOk());
            entityManager.flush();
            assertEquals(expected, jdbcTemplate.queryForObject(
                    "select extract(epoch from due_at - last_reviewed_at)::int from card_progress where card_id = ?",
                    Integer.class, cardId));
        }
    }

    @Test
    void undoesLatestReview() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int cardId = createCard(token, deckId);
        int first = reviewIdOf(review(token, cardId, "EASY"));
        makeDue(cardId);
        Map<String, Object> before = progressOf(cardId);
        int second = reviewIdOf(review(token, cardId, "AGAIN").andExpect(jsonPath("$.lapses").value(1)));

        undo(token, first).andExpect(status().isConflict());
        undo(newUserToken(), second).andExpect(status().isNotFound());
        undo(token, second).andExpect(status().isNoContent());
        undo(token, second).andExpect(status().isNotFound());
        assertEquals(before, progressOf(cardId));

        undo(token, first).andExpect(status().isNoContent());
        queue(token, deckId)
                .andExpect(jsonPath("$.newCount").value(1))
                .andExpect(jsonPath("$.cards[0].reps").value(0));
        send(GET, "/api/progress", token, null)
                .andExpect(jsonPath("$.streakDays").value(0))
                .andExpect(jsonPath("$.decks[0].newCardsLeftToday").value(20));
        review(token, cardId, "GOOD").andExpect(status().isOk());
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
        send(GET, "/api/progress", token, null).andExpect(jsonPath("$.decks[0].newCardsLeftToday").value(1));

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
    void limitsNewCardsInEachDeckSeparately() throws Exception {
        String token = newUserToken();
        int studied = createDeck(token);
        int first = createCard(token, studied);
        createCard(token, studied);
        int untouched = createDeck(token);
        createCard(token, untouched);
        createCard(token, untouched);
        send(PUT, "/api/users/me", token, "{\"newCardsPerDay\": 1}").andExpect(status().isOk());

        review(token, first, "GOOD").andExpect(status().isOk());

        queue(token, studied).andExpect(jsonPath("$.newCount").value(0));
        queue(token, untouched)
                .andExpect(jsonPath("$.newCount").value(1))
                .andExpect(jsonPath("$.cards.length()").value(1));
        send(GET, "/api/progress", token, null)
                .andExpect(jsonPath("$.decks[?(@.deckId == " + studied + ")].newCardsLeftToday").value(0))
                .andExpect(jsonPath("$.decks[?(@.deckId == " + untouched + ")].newCardsLeftToday").value(1));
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
                "{\"rating\": \"%s\", \"reps\": %d, \"durationMs\": 1500}".formatted(rating, repsOf(cardId)));
    }

    private int repsOf(int cardId) {
        entityManager.flush();
        return jdbcTemplate.queryForObject(
                "select coalesce(max(reps), 0) from card_progress where card_id = ?", Integer.class, cardId);
    }

    private ResultActions undo(String token, int reviewId) throws Exception {
        return send(DELETE, "/api/reviews/" + reviewId, token, null);
    }

    private int reviewIdOf(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.reviewId");
    }

    private Map<String, Object> progressOf(int cardId) {
        entityManager.flush();
        entityManager.clear();
        return jdbcTemplate.queryForMap("select * from card_progress where card_id = ?", cardId);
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
