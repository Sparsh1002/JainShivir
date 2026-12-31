-- Up Migration
-- Everything new is optional, because the children who are already registered have none of it.
ALTER TABLE children
    ADD COLUMN guardian_name text CHECK (btrim(guardian_name) <> '' AND char_length(guardian_name) <= 120),
    ADD COLUMN gender text CHECK (gender IN ('male', 'female')),
    ADD COLUMN school_class text CHECK (school_class IN ('nursery_kg', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'college')),
    ADD COLUMN state_code text CHECK (state_code ~ '^[A-Z]{2}$'),
    ADD COLUMN city text CHECK (char_length(city) BETWEEN 1 AND 100),
    ADD CONSTRAINT children_place_check CHECK ((state_code IS NULL) = (city IS NULL));

CREATE TABLE child_photos (
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    version uuid NOT NULL DEFAULT gen_random_uuid(),
    -- Always a JPEG. The server removes everything that is not needed to draw it.
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 524288),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (shivir_id, child_id),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);

-- What was changed, from what to what. Kept apart from audit_events, which never holds typed text, and gone with the child.
CREATE TABLE child_changes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    changed_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    changed_as text NOT NULL CHECK (changed_as IN ('staff', 'parent')),
    -- For example {"city": {"old": "Pune", "new": "Mumbai"}}. A photo is named by its version only.
    changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'object' AND changes <> '{}'),
    changed_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);
CREATE INDEX child_changes_child_idx ON child_changes (shivir_id, child_id, id DESC);
CREATE INDEX child_changes_changed_by_idx ON child_changes (changed_by);

-- Down Migration
DROP TABLE child_changes;
DROP TABLE child_photos;
ALTER TABLE children
    DROP CONSTRAINT children_place_check,
    DROP COLUMN city,
    DROP COLUMN state_code,
    DROP COLUMN school_class,
    DROP COLUMN gender,
    DROP COLUMN guardian_name;
