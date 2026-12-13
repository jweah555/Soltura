package com.soltura.backend.audio;

import java.util.Locale;
import java.util.Map;

/** Turns card texts that read badly aloud into something a voice can say. */
final class Pronouncer {

    private static final Map<String, String> SAY_INSTEAD = Map.ofEntries(
            // Alone, these can be read as the name of the letter.
            Map.entry("ES:y", "i"),
            Map.entry("FR:y", "i"),
            // Dictionary entries that repeat a word.
            Map.entry("ES:al final final", "al final"),
            Map.entry("ES:de de", "de"),
            Map.entry("ES:en torno a torno", "en torno a"),
            Map.entry("ES:no + obstante obstante", "no obstante"),
            Map.entry("ES:sin embargo embargo", "sin embargo"),
            Map.entry("ES:y pico :pico", "y pico"));

    private Pronouncer() {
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
