package com.soltura.backend.language;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;

import static org.springframework.http.HttpMethod.DELETE;
import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpMethod.POST;
import static org.springframework.http.HttpMethod.PUT;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class UserLanguageControllerTests extends ApiTestBase {

    private static final String SPANISH_A1 = """
            {"language": "ES", "level": "A1"}
            """;

    @Test
    void addsUpdatesAndRemovesLanguage() throws Exception {
        String token = newUserToken();
        send(POST, "/api/languages", token, SPANISH_A1).andExpect(status().isCreated());
        send(PUT, "/api/languages/ES", token, "{\"level\": \"B1\"}").andExpect(status().isOk());
        send(GET, "/api/languages", token, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].language").value("ES"))
                .andExpect(jsonPath("$[0].level").value("B1"));
        send(DELETE, "/api/languages/ES", token, null).andExpect(status().isNoContent());
        send(GET, "/api/languages", token, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void rejectsDuplicateAndUnsupportedLanguages() throws Exception {
        String token = newUserToken();
        send(POST, "/api/languages", token, SPANISH_A1).andExpect(status().isCreated());
        send(POST, "/api/languages", token, SPANISH_A1).andExpect(status().isConflict());
        send(POST, "/api/languages", token, "{\"language\": \"DE\", \"level\": \"A1\"}")
                .andExpect(status().isBadRequest());
        send(DELETE, "/api/languages/DE", token, null).andExpect(status().isBadRequest());
    }

    @Test
    void keepsLanguagesSeparateBetweenUsers() throws Exception {
        send(POST, "/api/languages", newUserToken(), SPANISH_A1).andExpect(status().isCreated());
        String other = newUserToken();
        send(GET, "/api/languages", other, null).andExpect(jsonPath("$.length()").value(0));
        send(DELETE, "/api/languages/ES", other, null).andExpect(status().isNotFound());
    }
}
