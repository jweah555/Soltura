package com.soltura.backend.audio;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.nio.ShortBuffer;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AudioTests extends ApiTestBase {

    private static final byte[] MP3 = {1, 2, 3};

    @Autowired
    private JdbcClient jdbcClient;

    @Test
    void findsTheRecordingForACard() throws Exception {
        int clip = addClip("ES", "palabra de prueba");
        String token = newUserToken();
        send(HttpMethod.POST, "/api/languages", token, "{\"language\": \"ES\", \"level\": \"A1\"}");
        send(HttpMethod.POST, "/api/languages", token, "{\"language\": \"FR\", \"level\": \"A1\"}");
        int spanish = idOf(send(HttpMethod.POST, "/api/decks", token, "{\"name\": \"S\", \"language\": \"ES\"}"));
        int french = idOf(send(HttpMethod.POST, "/api/decks", token, "{\"name\": \"F\", \"language\": \"FR\"}"));

        String card = "{\"front\": \"palabra de  prueba (nf) [x]\", \"back\": \"test word\"}";
        int cardId = idOf(send(HttpMethod.POST, "/api/decks/" + spanish + "/cards", token, card)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.audioId").value(clip)));
        send(HttpMethod.POST, "/api/decks/" + french + "/cards", token, card)
                .andExpect(jsonPath("$.audioId").value(nullValue()));
        send(HttpMethod.GET, "/api/decks/" + spanish + "/cards", token, null)
                .andExpect(jsonPath("$.content[0].audioId").value(clip));
        send(HttpMethod.GET, "/api/decks/" + spanish + "/cards/sample?size=10", token, null)
                .andExpect(jsonPath("$[0].audioId").value(clip));
        send(HttpMethod.GET, "/api/decks/" + spanish + "/review-queue?limit=10&zone=UTC", token, null)
                .andExpect(jsonPath("$.cards[0].audioId").value(clip));

        send(HttpMethod.PUT, "/api/cards/" + cardId, token, "{\"front\": \"otra cosa\", \"back\": \"other\"}")
                .andExpect(jsonPath("$.audioId").value(nullValue()));
    }

    @Test
    void playsOnlyForPeopleWhoLoggedIn() throws Exception {
        int clip = addClip("FR", "mot de test");
        send(HttpMethod.GET, "/api/audio/" + clip, newUserToken(), null)
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "audio/mpeg"))
                .andExpect(header().string("Cache-Control", containsString("immutable")))
                .andExpect(content().bytes(MP3));
        send(HttpMethod.GET, "/api/audio/" + clip, "invalid", null).andExpect(status().isUnauthorized());
        send(HttpMethod.GET, "/api/audio/0", newUserToken(), null).andExpect(status().isNotFound());
    }

    @Test
    void cleansUpTextsThatReadBadly() {
        assertEquals("Un élève, une élève.", Pronouncer.say("FR", "un/une élève"));
        assertEquals("Acuerdo, de acuerdo.", Pronouncer.say("ES", "acuerdo; de acuerdo"));
        assertEquals("Revés, al revés.", Pronouncer.say("ES", "revés: al revés:"));
        assertEquals("Sin embargo.", Pronouncer.say("ES", "sin embargo embargo"));
        assertEquals("Najé.", Pronouncer.say("FR", "nager"));
        assertEquals("On peut parler français ?", Pronouncer.say("FR", "On peut parler français ?"));
    }

    @Test
    void makesQuietAndLoudRecordingsEquallyLoud() {
        ShortBuffer quiet = tone(1_000);
        ShortBuffer loud = tone(20_000);
        assertTrue(MakeAudioRunner.evenOutVolume(quiet));
        assertTrue(MakeAudioRunner.evenOutVolume(loud));
        assertEquals(quiet.get(30), loud.get(30), 50);
        assertFalse(MakeAudioRunner.evenOutVolume(ShortBuffer.allocate(10_000)));
    }

    @Test
    void cutsStraySoundsAfterAWord() {
        ShortBuffer samples = ShortBuffer.allocate(48_000);
        samples.put(0, tone(5_000), 0, 10_000);
        samples.put(30_000, tone(5_000), 0, 5_000);
        assertEquals(10_000, MakeAudioRunner.spokenLength(samples, "une maison"), 5_500);
        assertTrue(MakeAudioRunner.spokenLength(samples, "Oui, une maison.") > 35_000);
    }

    private static ShortBuffer tone(int height) {
        ShortBuffer samples = ShortBuffer.allocate(10_000);
        for (int i = 0; i < samples.limit(); i++) {
            samples.put(i, (short) (height * Math.sin(i / 20.0)));
        }
        return samples;
    }

    private int addClip(String language, String text) {
        return jdbcClient.sql("""
                insert into audio_clips (language_code, spoken_text, voice, mp3) values (?, ?, 'test', ?)
                returning audio_clip_id
                """).params(language, text, MP3).query(Integer.class).single();
    }
}
