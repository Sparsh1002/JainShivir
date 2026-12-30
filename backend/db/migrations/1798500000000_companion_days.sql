-- Up Migration

-- Counts only. What people ask is never stored.
CREATE TABLE companion_days (
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    day date NOT NULL,
    ai_requests integer NOT NULL DEFAULT 0 CHECK (ai_requests >= 0),
    answered integer NOT NULL DEFAULT 0 CHECK (answered >= 0),
    correct integer NOT NULL DEFAULT 0 CHECK (correct BETWEEN 0 AND answered),
    PRIMARY KEY (account_id, day)
);

-- Down Migration

DROP TABLE companion_days;
