package com.soltura.backend.suggestion;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SuggestedDeckTests extends ApiTestBase {

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void addsSuggestedDeckOnceWithCardsInOrder() throws Exception {
        long suggestedDeckId = createSuggestedDeck();
        String token = newUserToken();
        String path = "/api/suggested-decks/" + suggestedDeckId + "/add";
        assertThat(deckIdFor(token, suggestedDeckId)).isNull();

        String body = send(POST, path, token, null).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        int deckId = JsonPath.read(body, "$.deckId");
        send(POST, path, token, null).andExpect(status().isOk()).andExpect(jsonPath("$.deckId").value(deckId));

        assertThat(deckIdFor(token, suggestedDeckId)).isEqualTo(deckId);
        assertThat(deckIdFor(newUserToken(), suggestedDeckId)).isNull();
        send(GET, "/api/decks", token, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].language").value("FR"));
        send(GET, "/api/decks/" + deckId + "/cards?oldestFirst=true", token, null)
                .andExpect(jsonPath("$.page.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].front").value("un"))
                .andExpect(jsonPath("$.content[1].front").value("deux"));

        send(DELETE, "/api/decks/" + deckId, token, null).andExpect(status().isNoContent());
        assertThat(deckIdFor(token, suggestedDeckId)).isNull();
        send(POST, path, token, null).andExpect(status().isOk());
    }

    @Test
    void rejectsUnknownSuggestedDeck() throws Exception {
        send(POST, "/api/suggested-decks/0/add", newUserToken(), null).andExpect(status().isNotFound());
    }

    private Integer deckIdFor(String token, long suggestedDeckId) throws Exception {
        String body = send(GET, "/api/suggested-decks", token, null).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + suggestedDeckId + ")].cardCount").value(2))
                .andReturn().getResponse().getContentAsString();
        List<Integer> deckIds = JsonPath.read(body, "$[?(@.id == " + suggestedDeckId + ")].deckId");
        return deckIds.getFirst();
    }

    private long createSuggestedDeck() {
        long id = jdbcClient.sql("""
                        insert into suggested_decks (language_code, name, description)
                        values ('FR', 'Test suggestion', 'Two numbers')
                        returning suggested_deck_id
                        """)
                .query(Long.class)
                .single();
        jdbcClient.sql("""
                        insert into suggested_cards (suggested_deck_id, position, front, back)
                        values (?, 2, 'deux', 'two'), (?, 1, 'un', 'one')
                        """)
                .param(id)
                .param(id)
                .update();
        return id;
    }
}
