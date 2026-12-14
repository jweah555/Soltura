package com.soltura.backend.card;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CardFlagTests extends ApiTestBase {

    @Test
    void flagsAndUnflagsOnlyYourOwnCards() throws Exception {
        String token = newUserToken();
        send(HttpMethod.POST, "/api/languages", token, "{\"language\": \"ES\", \"level\": \"A1\"}");
        int deck = idOf(send(HttpMethod.POST, "/api/decks", token, "{\"name\": \"S\", \"language\": \"ES\"}"));
        String path = "/api/decks/" + deck + "/cards";
        int first = idOf(send(HttpMethod.POST, path, token, "{\"front\": \"uno\", \"back\": \"one\"}"));
        send(HttpMethod.POST, path, token, "{\"front\": \"dos\", \"back\": \"two\"}");
        String flag = "/api/cards/" + first + "/flag";

        send(HttpMethod.PUT, flag, newUserToken(), null).andExpect(status().isNotFound());
        send(HttpMethod.PUT, flag, token, null).andExpect(status().isNoContent());
        send(HttpMethod.PUT, flag, token, null).andExpect(status().isNoContent());
        send(HttpMethod.GET, "/api/cards/flagged", token, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].front").value("uno"));
        send(HttpMethod.GET, "/api/cards/flagged", newUserToken(), null).andExpect(jsonPath("$.length()").value(0));

        send(HttpMethod.DELETE, flag, token, null).andExpect(status().isNoContent());
        send(HttpMethod.GET, "/api/cards/flagged", token, null).andExpect(jsonPath("$.length()").value(0));
    }
}
