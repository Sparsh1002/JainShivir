-- Up Migration

-- What "Ask Sadhu ji" remembers between visits. The columns are the whole list: note ids and one of three depths,
-- chosen from fixed lists, and a name the person typed. Nothing a person asked, and nothing the AI wrote, is kept.
CREATE TABLE companion_memory (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    enabled boolean NOT NULL DEFAULT true,
    topics text[] NOT NULL DEFAULT '{}' CHECK (cardinality(topics) <= 60),
    last_topic text CHECK (last_topic ~ '^[a-z-]{1,40}$'),
    depth text NOT NULL DEFAULT 'normal' CHECK (depth IN ('simple', 'normal', 'deeper')),
    call_name text NOT NULL DEFAULT '' CHECK (char_length(call_name) <= 40),
    updated_at timestamptz NOT NULL DEFAULT now(),
    -- Turned off means nothing is left, not only that nothing new is added.
    CHECK (enabled OR (topics = '{}' AND last_topic IS NULL AND depth = 'normal' AND call_name = ''))
);

-- Down Migration

DROP TABLE companion_memory;
