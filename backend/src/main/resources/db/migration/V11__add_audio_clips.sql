-- What is read aloud from the front of a card: the text without notes such as "(adj)".
CREATE FUNCTION spoken_text(front TEXT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    RETURN btrim(regexp_replace(regexp_replace(front, '\([^)]*\)|\[[^\]]*\]|[][()]', ' ', 'g'), '\s+', ' ', 'g'));

-- One recording for each text in a language, shared by every card with that text.
CREATE TABLE audio_clips (
    audio_clip_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    language_code VARCHAR(2) NOT NULL CHECK (language_code IN ('EN', 'ES', 'FR')),
    spoken_text VARCHAR(2000) NOT NULL,
    voice VARCHAR(50) NOT NULL,
    mp3 BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (language_code, spoken_text)
);
