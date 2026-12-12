CREATE TABLE card_progress (
    card_progress_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    card_id BIGINT NOT NULL REFERENCES cards (card_id) ON DELETE CASCADE,
    state VARCHAR(10) NOT NULL CHECK (state IN ('LEARNING', 'REVIEW', 'RELEARNING')),
    step INTEGER,
    stability DOUBLE PRECISION NOT NULL,
    difficulty DOUBLE PRECISION NOT NULL,
    due_at TIMESTAMPTZ NOT NULL,
    last_reviewed_at TIMESTAMPTZ NOT NULL,
    reps INTEGER NOT NULL,
    lapses INTEGER NOT NULL,
    CONSTRAINT card_progress_unique UNIQUE (card_id, user_id)
);

CREATE INDEX card_progress_user_due_idx ON card_progress (user_id, due_at);

CREATE TABLE review_logs (
    review_log_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    card_id BIGINT REFERENCES cards (card_id) ON DELETE SET NULL,
    rating VARCHAR(5) NOT NULL CHECK (rating IN ('AGAIN', 'HARD', 'GOOD', 'EASY')),
    duration_ms INTEGER,
    reviewed_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX review_logs_user_reviewed_idx ON review_logs (user_id, reviewed_at);
CREATE INDEX review_logs_card_id_idx ON review_logs (card_id);
