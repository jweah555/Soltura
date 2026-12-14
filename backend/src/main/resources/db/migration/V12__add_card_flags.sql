-- Set when someone flags a card as having a problem, such as wrong audio.
ALTER TABLE cards ADD COLUMN flagged_at TIMESTAMPTZ;

CREATE INDEX cards_flagged_idx ON cards (deck_id) WHERE flagged_at IS NOT NULL;
