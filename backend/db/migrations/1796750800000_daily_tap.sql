-- Up Migration

CREATE TABLE tap_types (
    code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9-]{0,31}$'),
    name_en text NOT NULL CHECK (btrim(name_en) <> ''),
    name_hi text NOT NULL CHECK (btrim(name_hi) <> ''),
    position smallint NOT NULL UNIQUE CHECK (position > 0)
);

INSERT INTO tap_types (code, name_en, name_hi, position) VALUES
    ('ekasana', 'Ekasana', 'एकासन', 1),
    ('ayambil', 'Ayambil', 'आयंबिल', 2),
    ('upvas', 'Upvas', 'उपवास', 3);

CREATE TABLE tap_marks (
    shivir_id uuid NOT NULL,
    event_date date NOT NULL,
    child_id uuid NOT NULL,
    status text REFERENCES tap_types (code),
    revision integer NOT NULL CHECK (revision > 0),
    updated_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (shivir_id, event_date, child_id),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);

CREATE INDEX tap_marks_by_child_idx ON tap_marks (shivir_id, child_id, event_date);
CREATE INDEX tap_marks_updated_by_idx ON tap_marks (updated_by);

CREATE TABLE tap_changes (
    shivir_id uuid NOT NULL,
    event_date date NOT NULL,
    child_id uuid NOT NULL,
    revision integer NOT NULL CHECK (revision > 0),
    previous_status text REFERENCES tap_types (code),
    status text REFERENCES tap_types (code),
    changed_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    changed_at timestamptz NOT NULL,
    PRIMARY KEY (shivir_id, event_date, child_id, revision),
    FOREIGN KEY (shivir_id, event_date, child_id)
        REFERENCES tap_marks (shivir_id, event_date, child_id) ON DELETE CASCADE,
    CHECK (previous_status IS DISTINCT FROM status)
);

CREATE INDEX tap_changes_changed_by_idx ON tap_changes (changed_by);

-- Down Migration

DROP TABLE tap_changes;
DROP TABLE tap_marks;
DROP TABLE tap_types;
