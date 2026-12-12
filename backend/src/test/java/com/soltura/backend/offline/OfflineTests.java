package com.soltura.backend.offline;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OfflineTests extends ApiTestBase {

    private static final String CHECKOUT = "/api/offline/checkout";

    @Test
    void locksStudyingAndSavesOfflineReviewsOnce() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int first = createCard(token, deckId);
        int second = createCard(token, deckId);
        send(GET, CHECKOUT, token, null).andExpect(status().isNoContent());

        UUID id = UUID.randomUUID();
        start(token, id).andExpect(status().isOk()).andExpect(jsonPath("$.deviceName").value("Android phone"));
        start(token, id).andExpect(status().isOk());
        start(token, UUID.randomUUID()).andExpect(status().isConflict());
        send(GET, CHECKOUT, token, null).andExpect(jsonPath("$.id").value(id.toString()));
        review(token, first).andExpect(status().isLocked());
        createCard(token, deckId);

        Instant now = Instant.now();
        String reviews = "{\"reviews\": [" + String.join(",",
                offlineReview(first, "GOOD", now.minus(Duration.ofDays(3))),
                offlineReview(second, "AGAIN", now.plus(Duration.ofDays(3))),
                offlineReview(0, "GOOD", now)) + "]}";
        String path = CHECKOUT + "/" + id + "/finish";
        send(POST, path, newUserToken(), reviews).andExpect(status().isNotFound());
        send(POST, path, token, reviews).andExpect(status().isOk())
                .andExpect(jsonPath("$.saved").value(2))
                .andExpect(jsonPath("$.skipped").value(1));
        send(POST, path, token, reviews).andExpect(status().isOk());

        String cards = send(GET, "/api/offline/decks/" + deckId + "/cards", token, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].progress.reps").value(1))
                .andExpect(jsonPath("$[1].progress.reps").value(1))
                .andExpect(jsonPath("$[2].progress").isEmpty())
                .andReturn().getResponse().getContentAsString();
        for (int index = 0; index < 2; index++) {
            Instant reviewedAt = Instant.parse(JsonPath.read(cards, "$[" + index + "].progress.lastReviewedAt"));
            assertThat(reviewedAt).isBetween(now.minusSeconds(60), Instant.now().plusSeconds(5));
        }
        review(token, createCard(token, deckId)).andExpect(status().isOk());
        start(token, id).andExpect(status().isConflict());
    }

    @Test
    void unlockingDiscardsOfflineReviews() throws Exception {
        String token = newUserToken();
        int card = createCard(token, createDeck(token));
        UUID id = UUID.randomUUID();
        start(token, id).andExpect(status().isOk());

        send(DELETE, CHECKOUT + "/" + id, newUserToken(), null).andExpect(status().isNoContent());
        review(token, card).andExpect(status().isLocked());
        send(DELETE, CHECKOUT + "/" + id, token, null).andExpect(status().isNoContent());
        send(POST, CHECKOUT + "/" + id + "/finish", token,
                "{\"reviews\": [" + offlineReview(card, "GOOD", Instant.now()) + "]}")
                .andExpect(status().isConflict());
        review(token, card).andExpect(status().isOk()).andExpect(jsonPath("$.reps").value(1));
    }

    @Test
    void hidesOtherUsersCards() throws Exception {
        int deckId = createDeck(newUserToken());
        send(GET, "/api/offline/decks/" + deckId + "/cards", newUserToken(), null).andExpect(status().isNotFound());
    }

    private ResultActions start(String token, UUID id) throws Exception {
        return send(POST, CHECKOUT, token, "{\"id\": \"" + id + "\", \"deviceName\": \"Android phone\"}");
    }

    private ResultActions review(String token, int cardId) throws Exception {
        return send(POST, "/api/cards/" + cardId + "/reviews", token, "{\"rating\": \"GOOD\", \"reps\": 0}");
    }

    private static String offlineReview(int cardId, String rating, Instant reviewedAt) {
        return "{\"cardId\": %d, \"rating\": \"%s\", \"durationMs\": 900, \"reviewedAt\": \"%s\"}"
                .formatted(cardId, rating, reviewedAt);
    }

    private int createDeck(String token) throws Exception {
        return idOf(send(POST, "/api/decks", token, "{\"name\": \"Verbs\", \"language\": \"FR\"}"));
    }

    private int createCard(String token, int deckId) throws Exception {
        return idOf(send(POST, "/api/decks/" + deckId + "/cards", token, "{\"front\": \"aller\", \"back\": \"to go\"}"));
    }
}
