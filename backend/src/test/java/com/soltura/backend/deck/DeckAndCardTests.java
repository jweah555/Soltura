package com.soltura.backend.deck;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;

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
