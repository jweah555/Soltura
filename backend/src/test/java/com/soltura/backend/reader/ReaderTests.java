package com.soltura.backend.reader;

import com.jayway.jsonpath.JsonPath;
import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ReaderTests extends ApiTestBase {

    private static final String WORDS = "/api/reader/FR/words";
    private static final String CHAT = word("chat", "cat", "Le chat est noir.");

    private static String word(String word, String meaning, String sentence) {
        return """
                {"word": "%s", "meaning": "%s", "sentence": "%s", "story": "a1"}""".formatted(word, meaning, sentence);
    }

    @Test
    void savesAWordWithItsSentenceInADeckThatOnlyTheReaderShows() throws Exception {
        String token = newUserToken();
        send(HttpMethod.GET, WORDS, token, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deckId").isEmpty())
                .andExpect(jsonPath("$.words.length()").value(0));

        send(HttpMethod.POST, WORDS, token, CHAT)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LEARNING"));
        send(HttpMethod.POST, WORDS, token, CHAT).andExpect(status().isOk());
        String saved = send(HttpMethod.GET, WORDS, token, null)
                .andExpect(jsonPath("$.words.length()").value(1))
                .andExpect(jsonPath("$.words[0].sentence").value("Le chat est noir."))
                .andReturn().getResponse().getContentAsString();

        int deck = JsonPath.read(saved, "$.deckId");
        send(HttpMethod.GET, "/api/decks", token, null).andExpect(jsonPath("$.length()").value(0));
        send(HttpMethod.GET, "/api/progress", token, null).andExpect(jsonPath("$.decks.length()").value(0));
        send(HttpMethod.GET, "/api/decks/" + deck + "/review-queue", token, null)
                .andExpect(jsonPath("$.newCount").value(1))
                .andExpect(jsonPath("$.cards[0].front").value("chat"))
                .andExpect(jsonPath("$.cards[0].back").value("cat · Le chat est noir."));
        send(HttpMethod.GET, WORDS, newUserToken(), null).andExpect(jsonPath("$.words.length()").value(0));
        send(HttpMethod.GET, "/api/reader/ES/words", token, null).andExpect(jsonPath("$.words.length()").value(0));
    }

    @Test
    void keepsEachMeaningOfAWordApart() throws Exception {
        String token = newUserToken();
        send(HttpMethod.POST, WORDS, token, word("file", "line", "La file est longue."));
        send(HttpMethod.POST, WORDS, token, word("file", "spins", "Elle file la laine."));
        send(HttpMethod.GET, WORDS, token, null).andExpect(jsonPath("$.words.length()").value(2));
    }

    @Test
    void marksWordsAsKnownWithoutTouchingTheOnesBeingLearned() throws Exception {
        String token = newUserToken();
        int chat = idOf(send(HttpMethod.POST, WORDS, token, CHAT));
        send(HttpMethod.POST, WORDS + "/known", token,
                "{\"words\": [" + CHAT + ", " + word("noir", "black", "Le chat est noir.") + "]}")
                .andExpect(status().isNoContent());
        send(HttpMethod.GET, WORDS, token, null)
                .andExpect(jsonPath("$.words.length()").value(2))
                .andExpect(jsonPath("$.words[?(@.word == 'chat')].status").value("LEARNING"))
                .andExpect(jsonPath("$.words[?(@.word == 'noir')].status").value("KNOWN"));

        String known = "/api/reader/words/" + chat + "/known";
        send(HttpMethod.POST, known, newUserToken(), null).andExpect(status().isNotFound());
        send(HttpMethod.POST, known, token, null).andExpect(status().isNoContent());
        String after = send(HttpMethod.GET, WORDS, token, null)
                .andExpect(jsonPath("$.words[?(@.word == 'chat')].status").value("KNOWN"))
                .andReturn().getResponse().getContentAsString();
        int deck = JsonPath.read(after, "$.deckId");
        send(HttpMethod.GET, "/api/decks/" + deck + "/review-queue", token, null)
                .andExpect(jsonPath("$.newCount").value(0));

        // A known word can be learned again.
        send(HttpMethod.POST, WORDS, token, CHAT).andExpect(jsonPath("$.status").value("LEARNING"));
    }

    @Test
    void removesAWordSoItIsNewAgain() throws Exception {
        String token = newUserToken();
        String path = "/api/reader/words/" + idOf(send(HttpMethod.POST, WORDS, token, CHAT));
        send(HttpMethod.DELETE, path, newUserToken(), null).andExpect(status().isNotFound());
        send(HttpMethod.DELETE, path, token, null).andExpect(status().isNoContent());
        send(HttpMethod.GET, WORDS, token, null).andExpect(jsonPath("$.words.length()").value(0));
    }
}
