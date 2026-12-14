package com.soltura.backend.audio;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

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
            // Two pronunciations. These spellings only have the one the suggested decks mean.
            Map.entry("EN:bow", "beau"),
            Map.entry("EN:close", "cloze"),
            Map.entry("EN:lead", "leed"),
            Map.entry("EN:live", "liv"),
            Map.entry("EN:read", "reed"),
            Map.entry("EN:row", "roe"),
            Map.entry("EN:sow", "sew"),
            Map.entry("EN:use", "yooz"),
            Map.entry("EN:wound", "woond"),
            // Dictionary entries that repeat a word.
            Map.entry("ES:al final final", "al final"),
            Map.entry("ES:de de", "de"),
            Map.entry("ES:en torno a torno", "en torno a"),
            Map.entry("ES:no + obstante obstante", "no obstante"),
            Map.entry("ES:sin embargo embargo", "sin embargo"),
            Map.entry("ES:y pico :pico", "y pico"));

    /** The voice that was checked by ear for the texts above. */
    private static final Map<String, String> VOICES = Map.ofEntries(
            Map.entry("EN:bow", "carly"),
            Map.entry("EN:close", "carly"),
            Map.entry("EN:invalid", "carly"),
            Map.entry("EN:lead", "carly"),
            Map.entry("EN:live", "carly"),
            Map.entry("EN:read", "carly"),
            Map.entry("EN:row", "carly"),
            Map.entry("EN:sow", "carly"),
            Map.entry("EN:tear", "carly"),
            Map.entry("EN:use", "dominic_32"),
            Map.entry("EN:wound", "carly"),
            Map.entry("ES:cooperación", "gabi-agent"),
            Map.entry("ES:mate", "fidel-agent"),
            Map.entry("ES:realmente", "gabi-agent"),
            Map.entry("FR:blaguer", "isabelle-agent"),
            Map.entry("FR:changer", "isabelle-agent"),
            Map.entry("FR:forger", "isabelle-agent"),
            Map.entry("FR:nager", "isabelle-agent"),
            Map.entry("FR:neiger", "isabelle-agent"));

    /** "Read" sounds like "reed" or "red". In these example sentences it is the one a voice should say. */
    private static final Set<String> READ_LIKE_REED = Set.of(
            "A library is a place where people can read books.",
            "Children learn to read at a gradual pace. They do not learn right away.",
            "Did you read the article in the newspaper about the soccer game?",
            "He had to read several books for class.",
            "He turned back to the previous page to read the paragraph again.",
            "I do not let anybody read my diary.",
            "I read the Bible every night before I go to sleep.",
            "Many people volunteered to help the adults learn to read.",
            "Samuel has made it a practice to read the newspaper every morning.",
            "She likes to read fashion magazines.");
    private static final Set<String> READ_LIKE_RED = Set.of(
            "He changed his outlook about rats after he read a book about them.",
            "He didn’t appear at all surprised when he read the article.",
            "He read the script of the play three times.",
            "I read an autobiography about my favorite entertainer.",
            "I read many significant novels as a literature major in university.",
            "I read my vocabulary list and highlighted the most difficult words.",
            "I was horrified when I read about the old lady who was attacked.",
            "Minerva was appalled when she read the email from her enemy.",
            "She read a book to keep from being idle.",
            "She read the students British version of the Chinese fairy tale.",
            "We read a biography about Charles Darwin in science class.");

    private Pronouncer() {
    }

    static Optional<String> voiceFor(String language, String text) {
        return Optional.ofNullable(VOICES.get(language + ":" + text));
    }

    static String say(String language, String text) {
        String words = SAY_INSTEAD.getOrDefault(language + ":" + text, withClearRead(language, text))
                .replaceFirst("^un/une (.+)$", "un $1, une $1")
                .replaceAll("\\s*[;:]\\s*$", "")
                .replaceAll("\\s*[;:]\\s+", ", ")
                .replace(" + ", " ");
        // Without an ending, the voice adds sounds of its own after a single word.
        String sentence = words.substring(0, 1).toUpperCase(Locale.ROOT) + words.substring(1);
        return sentence.matches(".*[.?!…]") ? sentence : sentence + ".";
    }

    private static String withClearRead(String language, String text) {
        if (!language.equals("EN")) {
            return text;
        }
        return READ_LIKE_REED.contains(text) ? text.replaceFirst("\\bread\\b", "reed")
                : READ_LIKE_RED.contains(text) ? text.replaceFirst("\\bread\\b", "red")
                : text;
    }
}
