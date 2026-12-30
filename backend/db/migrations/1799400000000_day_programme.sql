-- Up Migration

-- The day programme of a Shivir. Dates and times are the Shivir's own (India), so nothing is converted.
CREATE TABLE programme_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    event_date date NOT NULL,
    starts_at time NOT NULL,
    ends_at time,
    title text NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 120),
    note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 300),
    created_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at),
    -- Sending or copying the same item again never doubles it. This also keeps a day in order.
    UNIQUE (shivir_id, event_date, starts_at, title)
);
CREATE INDEX programme_items_created_by_idx ON programme_items (created_by);

-- Down Migration

DROP TABLE programme_items;
