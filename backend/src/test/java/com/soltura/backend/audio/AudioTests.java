package com.soltura.backend.audio;

import com.soltura.backend.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.nio.ShortBuffer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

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
    void playsOnlyForPeopleWithSuchACard() throws Exception {
        int clip = addClip("FR", "mot de test");
        String token = newUserToken();
        int deck = newDeck(token, "FR");
        send(HttpMethod.GET, "/api/audio/" + clip, token, null).andExpect(status().isNotFound());
        addCard(token, deck, "mot de test (nm)");
        send(HttpMethod.GET, "/api/audio/" + clip, token, null)
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "audio/mpeg"))
                .andExpect(header().string("Cache-Control", containsString("immutable")))
                .andExpect(content().bytes(MP3));
        send(HttpMethod.GET, "/api/audio/" + clip, "invalid", null).andExpect(status().isUnauthorized());
        send(HttpMethod.GET, "/api/audio/" + clip, newUserToken(), null).andExpect(status().isNotFound());
        send(HttpMethod.GET, "/api/audio/0", newUserToken(), null).andExpect(status().isNotFound());
    }

    @Test
    void findsAndPlaysTheRecordingOfAnExampleSentence() throws Exception {
        int clip = addClip("EN", "They tested the zz word.");
        String token = newUserToken();
        int deck = newDeck(token, "EN");
        send(HttpMethod.GET, "/api/audio/" + clip, token, null).andExpect(status().isNotFound());
        for (String back : List.of("prueba", "prueba · They tested the zz word", "a · b · They tested the zz word.")) {
            send(HttpMethod.POST, "/api/decks/" + deck + "/cards", token, card("zz", back))
                    .andExpect(jsonPath("$.sentenceAudioId").value(nullValue()));
        }
        send(HttpMethod.GET, "/api/audio/" + clip, token, null).andExpect(status().isNotFound());
        send(HttpMethod.POST, "/api/decks/" + deck + "/cards", token, card("zz", "prueba · They tested the zz word."))
                .andExpect(jsonPath("$.audioId").value(nullValue()))
                .andExpect(jsonPath("$.sentenceAudioId").value(clip));
        send(HttpMethod.GET, "/api/audio/" + clip, token, null).andExpect(status().isOk());
        send(HttpMethod.GET, "/api/audio/" + clip, newUserToken(), null).andExpect(status().isNotFound());
    }

    private static String card(String front, String back) {
        return "{\"front\": \"" + front + "\", \"back\": \"" + back + "\"}";
    }

    @Test
    void recordsNewCardsOnce() throws Exception {
        jdbcClient.sql("delete from audio_requests").update();
        addClip("ES", "ya grabada");
        String token = newUserToken();
        int spanish = newDeck(token, "ES");
        int english = newDeck(token, "EN");
        addCard(token, english, "an english card zz");
        addCard(token, spanish, "ya grabada (adj)");
        addCard(token, spanish, "123");
        addCard(token, spanish, "a".repeat(501));
        int renamed = addCard(token, spanish, "texto viejo zz");
        send(HttpMethod.PUT, "/api/cards/" + renamed, token, "{\"front\": \"texto nuevo zz\", \"back\": \"x\"}");
        send(HttpMethod.POST, "/api/decks/" + spanish + "/cards/import", token, """
                {"cards": [{"front": "importada zz", "back": "a"}, {"front": "importada  zz (f)", "back": "b"},
                    {"front": "silencio zz", "back": "c"}]}""").andExpect(status().isOk());

        FakeRecorder recorder = new FakeRecorder();
        new AudioRequests(jdbcClient, recorder, event -> { }).recordWaiting();

        assertEquals(List.of("texto nuevo zz", "an english card zz", "importada zz", "silencio zz", "silencio zz", "silencio zz"),
                recorder.asked.stream().sorted(Comparator.comparing(text -> !text.startsWith("texto"))).toList());
        send(HttpMethod.GET, "/api/decks/" + spanish + "/cards?search=importada", token, null)
                .andExpect(jsonPath("$.content[0].audioId").isNumber())
                .andExpect(jsonPath("$.content[1].audioId").isNumber());
    }

    @Test
    void stopsAtTheDailyLimitAndKeepsTheRest() throws Exception {
        jdbcClient.sql("delete from audio_requests").update();
        String token = newUserToken();
        int deck = newDeck(token, "FR");
        addCard(token, deck, "premier zz");
        jdbcClient.sql("""
                insert into audio_requests (user_id, language_code, spoken_text, recorded_at)
                select user_id, 'FR', n || repeat('x', 1500), now() from decks, generate_series(1, 10) n
                where deck_id = ?
                """).param(deck).update();

        FakeRecorder recorder = new FakeRecorder();
        AudioRequests requests = new AudioRequests(jdbcClient, recorder, event -> { });
        requests.recordWaiting();
        assertEquals(List.of(), recorder.asked);

        jdbcClient.sql("update audio_requests set recorded_at = now() - interval '25 hours' where recorded_at is not null")
                .update();
        requests.recordWaiting();
        assertEquals(List.of("premier zz"), recorder.asked);
    }

    @Test
    void cleansUpTextsThatReadBadly() {
        assertEquals("Un élève, une élève.", Pronouncer.say("FR", "un/une élève"));
        assertEquals("Acuerdo, de acuerdo.", Pronouncer.say("ES", "acuerdo; de acuerdo"));
        assertEquals("Revés, al revés.", Pronouncer.say("ES", "revés: al revés:"));
        assertEquals("Sin embargo.", Pronouncer.say("ES", "sin embargo embargo"));
        assertEquals("Najé.", Pronouncer.say("FR", "nager"));
        assertEquals("Reed.", Pronouncer.say("EN", "read"));
        assertEquals("I reed the Bible every night before I go to sleep.",
                Pronouncer.say("EN", "I read the Bible every night before I go to sleep."));
        assertEquals("He red the script of the play three times.",
                Pronouncer.say("EN", "He read the script of the play three times."));
        assertEquals("We read here.", Pronouncer.say("EN", "We read here."));
        assertEquals("On peut parler français ?", Pronouncer.say("FR", "On peut parler français ?"));
    }

    @Test
    void makesQuietAndLoudRecordingsEquallyLoud() {
        ShortBuffer quiet = tone(1_000);
        ShortBuffer loud = tone(20_000);
        assertTrue(Recorder.evenOutVolume(quiet));
        assertTrue(Recorder.evenOutVolume(loud));
        assertEquals(quiet.get(30), loud.get(30), 50);
        assertFalse(Recorder.evenOutVolume(ShortBuffer.allocate(10_000)));
    }

    @Test
    void noticesAMissingStart() {
        ShortBuffer samples = ShortBuffer.allocate(12_000);
        samples.put(2_000, tone(5_000), 0, 10_000);
        assertFalse(Recorder.startsCutOff(samples));
        assertTrue(Recorder.startsCutOff(tone(5_000)));
    }

    @Test
    void cutsStraySoundsAfterAWord() {
        ShortBuffer samples = ShortBuffer.allocate(48_000);
        samples.put(0, tone(5_000), 0, 10_000);
        samples.put(30_000, tone(5_000), 0, 8_000);
        assertEquals(10_000, Recorder.spokenLength(samples, "une maison"), 5_500);
        assertTrue(Recorder.spokenLength(samples, "Oui, une maison.") > 35_000);

        ShortBuffer shortGap = ShortBuffer.allocate(24_000);
        shortGap.put(0, tone(5_000), 0, 10_000);
        shortGap.put(15_000, tone(5_000), 0, 3_000);
        assertTrue(Recorder.spokenLength(shortGap, "raft") < 16_000);
        assertTrue(Recorder.spokenLength(shortGap, "une maison") > 17_000);
        assertTrue(Recorder.spokenLength(samples, "ir a clase cuando no hay clase") > 35_000);
    }

    @Test
    void dropsStraySoundsAfterSentencesAndShortensPauses() {
        ShortBuffer samples = ShortBuffer.allocate(60_000);
        samples.put(0, tone(5_000), 0, 10_000);
        samples.put(20_000, tone(5_000), 0, 10_000);
        samples.put(50_000, tone(5_000), 0, 2_000);
        String text = "Je commence dès ce soir.";
        int length = Recorder.spokenLength(samples, text);
        assertEquals(30_000, length, 5_500);
        assertTrue(Recorder.spokenLength(samples, "Oui, je commence dès ce soir.") > 50_000);

        assertEquals(20, Recorder.longestPause(samples, length), 1);
        int shorter = Recorder.shortenPauses(samples, length);
        assertEquals(6, Recorder.longestPause(samples, shorter), 1);
        assertEquals(length - 14 * 480, shorter, 1_000);
    }

    @Test
    void triesOtherEndingsOnlyForPlainSentences() {
        assertEquals(
                List.of("Le vélo est à moi.", "Le vélo est à moi…", "Le vélo est à moi !"),
                Recorder.inputs("Le vélo est à moi.", "Le vélo est à moi."));
        assertEquals(1, Recorder.inputs("On va où demain ?", "On va où demain ?").size());
        assertEquals(1, Recorder.inputs("Une maison.", "une maison").size());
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

    private int newDeck(String token, String language) throws Exception {
        send(HttpMethod.POST, "/api/languages", token, "{\"language\": \"" + language + "\", \"level\": \"A1\"}");
        return idOf(send(HttpMethod.POST, "/api/decks", token,
                "{\"name\": \"D\", \"language\": \"" + language + "\"}"));
    }

    private int addCard(String token, int deckId, String front) throws Exception {
        return idOf(send(HttpMethod.POST, "/api/decks/" + deckId + "/cards", token,
                "{\"front\": \"" + front + "\", \"back\": \"x\"}").andExpect(status().isCreated()));
    }

    /** Saves a recording without asking Speechify. Finds no sound in texts that start with "silencio". */
    private class FakeRecorder extends Recorder {

        private final List<String> asked = new ArrayList<>();

        FakeRecorder() {
            super(jdbcClient, "key");
        }

        @Override
        boolean record(String language, String text) {
            asked.add(text);
            if (text.startsWith("silencio")) {
                return false;
            }
            addClip(language, text);
            return true;
        }
    }
}
