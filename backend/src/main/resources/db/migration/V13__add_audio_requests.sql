-- Texts from people's own cards that are waiting for a recording, and those recorded for them.
CREATE TABLE audio_requests (
    audio_request_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    language_code VARCHAR(2) NOT NULL CHECK (language_code IN ('EN', 'ES', 'FR')),
    spoken_text VARCHAR(2000) NOT NULL,
    failures INTEGER NOT NULL DEFAULT 0,
    claimed_at TIMESTAMPTZ,
    recorded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, language_code, spoken_text)
);

CREATE INDEX audio_requests_waiting_idx ON audio_requests (audio_request_id) WHERE recorded_at IS NULL;

-- Finds the cards a recording belongs to. Hashed, because long texts don't fit in an index.
CREATE INDEX cards_spoken_text_idx ON cards (md5(spoken_text(front)));
