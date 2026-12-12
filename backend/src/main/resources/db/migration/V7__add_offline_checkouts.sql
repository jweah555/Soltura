CREATE TABLE offline_checkouts (
    checkout_id UUID PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    device_name VARCHAR(60) NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    synced BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX offline_checkouts_active_unique ON offline_checkouts (user_id) WHERE ended_at IS NULL;

CREATE INDEX offline_checkouts_user_id_idx ON offline_checkouts (user_id);
