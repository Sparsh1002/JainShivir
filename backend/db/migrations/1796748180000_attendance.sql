-- Up Migration

CREATE INDEX children_roster_order_idx ON children (shivir_id, display_name, id);

CREATE TABLE attendance_marks (
    shivir_id uuid NOT NULL,
    event_date date NOT NULL,
    child_id uuid NOT NULL,
    status text CHECK (status IN ('present', 'absent')),
    revision integer NOT NULL CHECK (revision > 0),
    updated_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (shivir_id, event_date, child_id),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);

CREATE INDEX attendance_marks_by_child_idx ON attendance_marks (shivir_id, child_id, event_date);
CREATE INDEX attendance_marks_updated_by_idx ON attendance_marks (updated_by);

CREATE TABLE attendance_changes (
    shivir_id uuid NOT NULL,
    event_date date NOT NULL,
    child_id uuid NOT NULL,
    revision integer NOT NULL CHECK (revision > 0),
    previous_status text CHECK (previous_status IN ('present', 'absent')),
    status text CHECK (status IN ('present', 'absent')),
    changed_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    changed_at timestamptz NOT NULL,
    PRIMARY KEY (shivir_id, event_date, child_id, revision),
    FOREIGN KEY (shivir_id, event_date, child_id)
        REFERENCES attendance_marks (shivir_id, event_date, child_id) ON DELETE CASCADE,
    CHECK (previous_status IS DISTINCT FROM status)
);

CREATE INDEX attendance_changes_changed_by_idx ON attendance_changes (changed_by);

-- Down Migration

DROP TABLE attendance_changes;
DROP TABLE attendance_marks;
DROP INDEX children_roster_order_idx;
