CREATE TABLE suggested_decks (
    suggested_deck_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    language_code VARCHAR(2) NOT NULL CHECK (language_code IN ('EN', 'ES', 'FR')),
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(300) NOT NULL
);

CREATE TABLE suggested_cards (
    suggested_deck_id BIGINT NOT NULL REFERENCES suggested_decks (suggested_deck_id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    front VARCHAR(2000) NOT NULL,
    back VARCHAR(2000) NOT NULL,
    PRIMARY KEY (suggested_deck_id, position)
);

ALTER TABLE decks
    ADD COLUMN suggested_deck_id BIGINT REFERENCES suggested_decks (suggested_deck_id) ON DELETE SET NULL;

CREATE UNIQUE INDEX decks_user_suggested_deck_unique ON decks (user_id, suggested_deck_id)
    WHERE suggested_deck_id IS NOT NULL;

CREATE INDEX decks_suggested_deck_id_idx ON decks (suggested_deck_id)
    WHERE suggested_deck_id IS NOT NULL;
