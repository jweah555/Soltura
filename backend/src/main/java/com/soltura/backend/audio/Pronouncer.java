package com.soltura.backend.audio;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/** Turns card texts that read badly aloud into something a voice can say. */
final class Pronouncer {

    private static final Map<String, String> SAY_INSTEAD = Map.ofEntries(
            // Alone, these can be read as the name of the letter.
            Map.entry("ES:y", "i"),
            Map.entry("FR:y", "i"),
            // Read with a wrong "g" or ending when spelled normally. These sound the same in French.
            Map.entry("FR:blaguer", "blagué"),
            Map.entry("FR:changer", "chanjé"),
            Map.entry("FR:forger", "forjé"),
            Map.entry("FR:nager", "najé"),
            Map.entry("FR:neiger", "neijé"),
            // A swallowed "o", the stress on the wrong part, and a stray sound at the start.
            Map.entry("ES:cooperación", "co-operación"),
            Map.entry("ES:mate", "máte"),
            Map.entry("ES:realmente", "reálmente"),
            // Dictionary entries that repeat a word.
            Map.entry("ES:al final final", "al final"),
            Map.entry("ES:de de", "de"),
            Map.entry("ES:en torno a torno", "en torno a"),
            Map.entry("ES:no + obstante obstante", "no obstante"),
            Map.entry("ES:sin embargo embargo", "sin embargo"),
            Map.entry("ES:y pico :pico", "y pico"));

    /** The voice that was checked by ear for the texts above. */
    private static final Map<String, String> VOICES = Map.of(
            "ES:cooperación", "gabi-agent",
            "ES:mate", "fidel-agent",
            "ES:realmente", "gabi-agent",
            "FR:blaguer", "isabelle-agent",
            "FR:changer", "isabelle-agent",
            "FR:forger", "isabelle-agent",
            "FR:nager", "isabelle-agent",
            "FR:neiger", "isabelle-agent");

    private Pronouncer() {
    }

    static Optional<String> voiceFor(String language, String text) {
        return Optional.ofNullable(VOICES.get(language + ":" + text));
    }

    static String say(String language, String text) {
        String words = SAY_INSTEAD.getOrDefault(language + ":" + text, text)
                .replaceFirst("^un/une (.+)$", "un $1, une $1")
                .replaceAll("\\s*[;:]\\s*$", "")
                .replaceAll("\\s*[;:]\\s+", ", ")
                .replace(" + ", " ");
        // Without an ending, the voice adds sounds of its own after a single word.
        String sentence = words.substring(0, 1).toUpperCase(Locale.ROOT) + words.substring(1);
        return sentence.matches(".*[.?!…]") ? sentence : sentence + ".";
    }
}
