-- Up Migration

ALTER TABLE auth_otp_challenges
    ADD COLUMN invitation_hash bytea CHECK (octet_length(invitation_hash) = 32),
    ADD COLUMN registration_name text CHECK (char_length(btrim(registration_name)) BETWEEN 1 AND 120),
    ADD CHECK ((invitation_hash IS NULL) = (registration_name IS NULL));

CREATE TABLE auth_request_limits (
    source_hash bytea PRIMARY KEY CHECK (octet_length(source_hash) = 32),
    window_started_at timestamptz NOT NULL,
    request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 120)
);

CREATE INDEX auth_request_limits_window_idx ON auth_request_limits (window_started_at);

-- Down Migration

DROP TABLE auth_request_limits;
ALTER TABLE auth_otp_challenges DROP COLUMN invitation_hash, DROP COLUMN registration_name;
