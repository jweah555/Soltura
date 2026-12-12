ALTER TABLE review_logs
    ADD COLUMN previous_state VARCHAR(10) CHECK (previous_state IN ('LEARNING', 'REVIEW', 'RELEARNING')),
    ADD COLUMN previous_step INTEGER,
    ADD COLUMN previous_stability DOUBLE PRECISION,
    ADD COLUMN previous_difficulty DOUBLE PRECISION,
    ADD COLUMN previous_due_at TIMESTAMPTZ,
    ADD COLUMN previous_reviewed_at TIMESTAMPTZ;

CREATE EXTENSION IF NOT EXISTS unaccent;
