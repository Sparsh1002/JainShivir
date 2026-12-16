-- Up Migration

CREATE TABLE auth_email_identities (
    email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND email <> ''),
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE
);

CREATE INDEX auth_email_identities_account_idx ON auth_email_identities (account_id);

CREATE TABLE auth_otp_challenges (
    email text PRIMARY KEY,
    id uuid NOT NULL UNIQUE,
    code_hash bytea NOT NULL CHECK (octet_length(code_hash) = 32),
    issued_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    window_started_at timestamptz NOT NULL,
    request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 5),
    failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 5),
    consumed_at timestamptz
);

CREATE TABLE auth_sessions (
    token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

CREATE INDEX auth_sessions_account_idx ON auth_sessions (account_id);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions (expires_at);

-- Down Migration

DROP TABLE auth_sessions;
DROP TABLE auth_otp_challenges;
DROP TABLE auth_email_identities;
