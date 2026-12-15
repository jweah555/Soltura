-- The deck that holds the words someone saves in the Reader. It only shows in the Reader, one per language.
ALTER TABLE decks ADD COLUMN reader BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX decks_user_reader_unique ON decks (user_id, language_code) WHERE reader;

-- Words met in the Reader. A word is being learned while it has a card, and known when it has none.
-- The same word with another meaning is a separate row.
CREATE TABLE reader_words (
    reader_word_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    language_code VARCHAR(2) NOT NULL CHECK (language_code IN ('EN', 'ES', 'FR')),
    word VARCHAR(100) NOT NULL,
    meaning VARCHAR(200) NOT NULL,
    sentence VARCHAR(1000) NOT NULL,
    story VARCHAR(100) NOT NULL,
    card_id BIGINT UNIQUE REFERENCES cards (card_id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT reader_words_unique UNIQUE (user_id, language_code, word, meaning)
);
