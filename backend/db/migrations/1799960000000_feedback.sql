-- Up Migration

-- What people write to the team from their profile. It uses only the accounts table, so it does not matter which later migrations are there.
-- A message can say something personal, so it goes when the account goes. The server removes it after a year at the latest.
CREATE TABLE feedback (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    at timestamptz NOT NULL DEFAULT now(),
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    -- Made by the app. A message that is sent again after a lost answer is stored once.
    client_id uuid NOT NULL,
    category text NOT NULL CHECK (category IN ('broken', 'idea', 'content', 'sound', 'account', 'other')),
    message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 1000),
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'seen', 'done')),
    version text NOT NULL CHECK (version ~ '^[a-z0-9.-]{1,20}$'),
    page text NOT NULL CHECK (page ~ '^[a-z_]{1,40}$'),
    device text NOT NULL CHECK (device IN ('phone', 'web')),
    locale text NOT NULL CHECK (locale IN ('en', 'hi', 'hinglish')),
    theme text NOT NULL CHECK (theme IN ('light', 'dark')),
    -- The request that failed shortly before, as it is called in the technical records.
    request_id uuid,
    UNIQUE (account_id, client_id)
);
CREATE INDEX feedback_at_idx ON feedback (at DESC, id DESC);
CREATE INDEX feedback_account_idx ON feedback (account_id, at DESC);

-- Down Migration

DROP TABLE feedback;
