-- Up Migration

-- Personal practice and preferences follow the signed-in account across devices.
CREATE TABLE account_practice (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    sadhana_days jsonb NOT NULL DEFAULT '{}'::jsonb,
    sadhana_list jsonb,
    jaap_days jsonb NOT NULL DEFAULT '{}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE account_preferences (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
    language text CHECK (language IS NULL OR language IN ('hi', 'en', 'hinglish')),
    theme text CHECK (theme IS NULL OR theme IN ('system', 'light', 'dark')),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration

DROP TABLE IF EXISTS account_preferences;
DROP TABLE IF EXISTS account_practice;
