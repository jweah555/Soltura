package com.soltura.backend.deck;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DeckAndCardTests extends ApiTestBase {

    private static final String CARD = """
            {"front": "está", "back": "is"}
            """;

    @Test
    void createsRenamesAndDeletesDeckWithItsCards() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        int cardId = createCard(token, deckId);

        send(PUT, "/api/decks/" + deckId, token, "{\"name\": \" Verbs \"}").andExpect(status().isOk());
        send(GET, "/api/decks", token, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Verbs"))
                .andExpect(jsonPath("$[0].language").value("ES"));

        send(DELETE, "/api/decks/" + deckId, token, null).andExpect(status().isNoContent());
        send(GET, "/api/decks", token, null).andExpect(jsonPath("$.length()").value(0));
        send(PUT, "/api/cards/" + cardId, token, CARD).andExpect(status().isNotFound());
    }

    @Test
    void createsEditsAndDeletesCard() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        createCard(token, deckId);
        int cardId = createCard(token, deckId);

        send(PUT, "/api/cards/" + cardId, token, "{\"front\": \"estás\", \"back\": \"you are\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deckId").value(deckId));
        send(GET, "/api/decks/" + deckId + "/cards?size=1", token, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].front").value("estás"))
                .andExpect(jsonPath("$.page.totalElements").value(2));

        send(DELETE, "/api/cards/" + cardId, token, null).andExpect(status().isNoContent());
        send(GET, "/api/decks/" + deckId + "/cards", token, null)
                .andExpect(jsonPath("$.page.totalElements").value(1));
    }

    @Test
    void importsCardsInOrderAndSkipsDuplicates() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        createCard(token, deckId);
        String path = "/api/decks/" + deckId + "/cards/import";
        String body = """
                {"cards": [
                    {"front": " un ", "back": "a"},
                    {"front": "está", "back": "is"},
                    {"front": "un", "back": "a"},
                    {"front": "un", "back": "one"},
                    {"front": "comillas \\"y\\" {llaves}, \\\\", "back": "quotes"}
                ]}
                """;

        send(POST, path, token, body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.added").value(3))
                .andExpect(jsonPath("$.skipped").value(2));
        send(POST, path, token, body).andExpect(jsonPath("$.added").value(0));
        send(GET, "/api/decks/" + deckId + "/cards", token, null)
                .andExpect(jsonPath("$.page.totalElements").value(4))
                .andExpect(jsonPath("$.content[0].front").value("comillas \"y\" {llaves}, \\"))
                .andExpect(jsonPath("$.content[1].back").value("one"))
                .andExpect(jsonPath("$.content[2].front").value("un"));

        send(POST, path, newUserToken(), body).andExpect(status().isNotFound());
        send(POST, path, token, "{\"cards\": []}").andExpect(status().isBadRequest());
        send(POST, path, token, "{\"cards\": [{\"front\": \"a\", \"back\": \" \"}]}").andExpect(status().isBadRequest());
    }

    @Test
    void ordersAndSearchesCards() throws Exception {
        String token = newUserToken();
        String cards = "/api/decks/" + createDeck(token) + "/cards";
        send(POST, cards + "/import", token, """
                {"cards": [
                    {"front": "Être", "back": "to be"},
                    {"front": "manger", "back": "to eat"},
                    {"front": "100%", "back": "fully"}
                ]}
                """).andExpect(status().isOk());
        send(GET, cards, token, null).andExpect(jsonPath("$.content[0].front").value("100%"));
        send(GET, cards + "?oldestFirst=true&size=2", token, null)
                .andExpect(jsonPath("$.content[0].front").value("Être"))
                .andExpect(jsonPath("$.content[1].front").value("manger"));
        send(GET, cards + "?oldestFirst=true&size=2&page=1", token, null)
                .andExpect(jsonPath("$.content[0].front").value("100%"));
        send(GET, cards + "?search=etre", token, null)
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].back").value("to be"));
        send(GET, cards + "?search=ÊTRE", token, null).andExpect(jsonPath("$.page.totalElements").value(1));
        send(GET, cards + "?search=TO", token, null).andExpect(jsonPath("$.page.totalElements").value(2));
        send(GET, cards + "?search=_", token, null).andExpect(jsonPath("$.page.totalElements").value(0));
        send(GET, cards + "?search= ", token, null).andExpect(jsonPath("$.page.totalElements").value(3));
        send(GET, cards + "?search=" + "a".repeat(201), token, null).andExpect(status().isBadRequest());
    }

    @Test
    void picksRandomCards() throws Exception {
        String token = newUserToken();
        int deckId = idOf(send(POST, "/api/decks", token, "{\"name\": \"Sample\", \"language\": \"FR\"}"));
        String cards = "/api/decks/" + deckId + "/cards";
        for (int i = 0; i < 12; i++) {
            send(POST, cards, token, "{\"front\": \"front %d\", \"back\": \"back\"}".formatted(i));
        }

        Set<List<Integer>> samples = new HashSet<>();
        for (int i = 0; i < 5; i++) {
            List<Integer> ids = JsonPath.read(send(GET, cards + "/sample?size=10", token, null)
                    .andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString(), "$[*].id");
            assertEquals(10, new HashSet<>(ids).size());
            samples.add(ids);
        }
        assertTrue(samples.size() > 1);

        send(GET, cards + "/sample?size=50", token, null).andExpect(jsonPath("$.length()").value(12));
        send(GET, cards + "/sample?size=51", token, null).andExpect(status().isBadRequest());
        send(GET, cards + "/sample?size=10", newUserToken(), null).andExpect(status().isNotFound());
    }

    @Test
    void hidesDecksAndCardsFromOtherUsers() throws Exception {
        String owner = newUserToken();
        int deckId = createDeck(owner);
        int cardId = createCard(owner, deckId);
        String other = newUserToken();

        send(GET, "/api/decks", other, null).andExpect(jsonPath("$.length()").value(0));
        send(PUT, "/api/decks/" + deckId, other, "{\"name\": \"Mine\"}").andExpect(status().isNotFound());
        send(DELETE, "/api/decks/" + deckId, other, null).andExpect(status().isNotFound());
        send(GET, "/api/decks/" + deckId + "/cards", other, null).andExpect(status().isNotFound());
        send(POST, "/api/decks/" + deckId + "/cards", other, CARD).andExpect(status().isNotFound());
        send(PUT, "/api/cards/" + cardId, other, CARD).andExpect(status().isNotFound());
        send(DELETE, "/api/cards/" + cardId, other, null).andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidInput() throws Exception {
        String token = newUserToken();
        int deckId = createDeck(token);
        send(POST, "/api/decks", token, "{\"name\": \" \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").isNotEmpty())
                .andExpect(jsonPath("$.errors.language").isNotEmpty());
        send(POST, "/api/decks/" + deckId + "/cards", token, "{\"front\": \"hola\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.back").isNotEmpty());
        send(GET, "/api/decks/" + deckId + "/cards?size=1000", token, null).andExpect(status().isBadRequest());
    }

    private int createDeck(String token) throws Exception {
        return idOf(send(POST, "/api/decks", token, "{\"language\": \"ES\", \"name\": \"Spanish\"}")
                .andExpect(status().isCreated()));
    }

    private int createCard(String token, int deckId) throws Exception {
        return idOf(send(POST, "/api/decks/" + deckId + "/cards", token, CARD).andExpect(status().isCreated()));
    }
}
