package com.soltura.backend.reader;

import com.soltura.backend.card.CardRequest;
import com.soltura.backend.card.CardService;
import com.soltura.backend.language.Language;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
public class ReaderService {

    /** A word counts as known once its card will be remembered for about this many days. */
    private static final int KNOWN_AFTER_DAYS = 21;

    private static final String SELECT_WORDS = """
            select w.reader_word_id, w.word, w.meaning, w.sentence, w.story, w.card_id, a.audio_clip_id,
                w.card_id is null or coalesce(p.state = 'REVIEW' and p.stability >= %d, false) as known
            from reader_words w
            left join card_progress p on p.card_id = w.card_id and p.user_id = w.user_id
            left join audio_clips a on a.language_code = w.language_code and a.spoken_text = spoken_text(w.word)
                and w.card_id is not null
            """.formatted(KNOWN_AFTER_DAYS);

    private final JdbcClient jdbcClient;
    private final CardService cardService;

    public ReaderService(JdbcClient jdbcClient, CardService cardService) {
        this.jdbcClient = jdbcClient;
        this.cardService = cardService;
    }

    /** Newest first. */
    @Transactional(readOnly = true)
    public ReaderWordsResponse words(Long userId, Language language) {
        List<ReaderWordResponse> words = jdbcClient
                .sql(SELECT_WORDS + " where w.user_id = ? and w.language_code = ? order by w.reader_word_id desc")
                .param(userId)
                .param(language.name())
                .query((row, index) -> new ReaderWordResponse(
                        row.getLong("reader_word_id"),
                        row.getString("word"),
                        row.getString("meaning"),
                        row.getString("sentence"),
                        row.getString("story"),
                        row.getBoolean("known")
                                ? ReaderWordResponse.Status.KNOWN
                                : ReaderWordResponse.Status.LEARNING,
                        row.getObject("card_id", Long.class),
                        row.getObject("audio_clip_id", Long.class)))
                .list();
        return new ReaderWordsResponse(findDeck(userId, language).orElse(null), words);
    }

    /** Saves the word with a card to practice. Saving it again changes nothing. */
    @Transactional
    public ReaderWordResponse learn(Long userId, Language language, ReaderWordRequest request) {
        insert(userId, language, request);
        // The lock keeps two quick taps from making two cards.
        Long wordId = jdbcClient.sql("""
                        select reader_word_id from reader_words
                        where user_id = ? and language_code = ? and word = ? and meaning = ?
                        for update
                        """)
                .param(userId)
                .param(language.name())
                .param(request.word().strip())
                .param(request.meaning().strip())
                .query(Long.class)
                .single();
        if (cardOf(wordId).isEmpty()) {
            // The same form as the suggested decks: the meaning, then an example sentence.
            String back = request.meaning().strip() + " · " + request.sentence().strip();
            Long cardId = cardService
                    .create(userId, deckFor(userId, language), new CardRequest(request.word().strip(), back))
                    .id();
            jdbcClient.sql("update reader_words set card_id = ?, sentence = ?, story = ? where reader_word_id = ?")
                    .param(cardId)
                    .param(request.sentence().strip())
                    .param(request.story())
                    .param(wordId)
                    .update();
        }
        return words(userId, language).words().stream()
                .filter(word -> word.id().equals(wordId))
                .findFirst()
                .orElseThrow();
    }

    /** Words already being learned stay as they are. */
    @Transactional
    public void addKnown(Long userId, Language language, List<ReaderWordRequest> words) {
        words.forEach(word -> insert(userId, language, word));
    }

    @Transactional
    public void markKnown(Long userId, Long wordId) {
        requireOwned(userId, wordId);
        cardOf(wordId).ifPresent(cardId -> {
            // Taken off the word first, because deleting the card deletes its word too.
            jdbcClient.sql("update reader_words set card_id = null where reader_word_id = ?").param(wordId).update();
            cardService.delete(userId, cardId);
        });
    }

    /** The word becomes new again. */
    @Transactional
    public void remove(Long userId, Long wordId) {
        markKnown(userId, wordId);
        jdbcClient.sql("delete from reader_words where reader_word_id = ?").param(wordId).update();
    }

    private void insert(Long userId, Language language, ReaderWordRequest request) {
        jdbcClient.sql("""
                        insert into reader_words (user_id, language_code, word, meaning, sentence, story)
                        values (?, ?, ?, ?, ?, ?)
                        on conflict (user_id, language_code, word, meaning) do nothing
                        """)
                .param(userId)
                .param(language.name())
                .param(request.word().strip())
                .param(request.meaning().strip())
                .param(request.sentence().strip())
                .param(request.story())
                .update();
    }

    private void requireOwned(Long userId, Long wordId) {
        jdbcClient.sql("select 1 from reader_words where reader_word_id = ? and user_id = ? for update")
                .param(wordId)
                .param(userId)
                .query(Integer.class)
                .optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found"));
    }

    private Optional<Long> cardOf(Long wordId) {
        return jdbcClient.sql("select card_id from reader_words where reader_word_id = ? and card_id is not null")
                .param(wordId)
                .query(Long.class)
                .optional();
    }

    private Optional<Long> findDeck(Long userId, Language language) {
        return jdbcClient.sql("select deck_id from decks where user_id = ? and language_code = ? and reader")
                .param(userId)
                .param(language.name())
                .query(Long.class)
                .optional();
    }

    private Long deckFor(Long userId, Language language) {
        jdbcClient.sql("""
                        insert into decks (user_id, language_code, name, reader) values (?, ?, 'My words', true)
                        on conflict (user_id, language_code) where reader do nothing
                        """)
                .param(userId)
                .param(language.name())
                .update();
        return findDeck(userId, language).orElseThrow();
    }
}
