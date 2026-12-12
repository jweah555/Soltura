ALTER TABLE users
    ADD COLUMN new_cards_per_day INTEGER NOT NULL DEFAULT 20 CHECK (new_cards_per_day BETWEEN 0 AND 9999);

ALTER TABLE card_progress ADD COLUMN started_at TIMESTAMPTZ DEFAULT now();

UPDATE card_progress p
SET started_at = COALESCE(
    (SELECT min(l.reviewed_at) FROM review_logs l WHERE l.card_id = p.card_id AND l.user_id = p.user_id),
    p.last_reviewed_at);

ALTER TABLE card_progress ALTER COLUMN started_at SET NOT NULL;

CREATE INDEX card_progress_user_started_idx ON card_progress (user_id, started_at);
