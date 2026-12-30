-- Up Migration

-- Optional groups of children. A child is in one group or none, and stays when the group is removed.
CREATE TABLE child_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 40),
    UNIQUE (shivir_id, id)
);
CREATE UNIQUE INDEX child_groups_name_idx ON child_groups (shivir_id, lower(name));

ALTER TABLE children
    ADD COLUMN group_id uuid,
    ADD CONSTRAINT children_group_fkey FOREIGN KEY (shivir_id, group_id)
        REFERENCES child_groups (shivir_id, id) ON DELETE SET NULL (group_id);
CREATE INDEX children_group_idx ON children (shivir_id, group_id) WHERE group_id IS NOT NULL;

-- A Tap entry without a Shivir is built in. The others belong to one Shivir, and only there can they be chosen.
-- Records point at an entry without a cascade, so one that was ever used cannot be deleted.
ALTER TABLE tap_types DROP CONSTRAINT tap_types_position_key;
ALTER TABLE tap_types
    ALTER COLUMN position DROP NOT NULL,
    ADD COLUMN shivir_id uuid REFERENCES shivirs (id) ON DELETE CASCADE,
    ADD COLUMN name_hinglish text CHECK (btrim(name_hinglish) <> ''),
    ADD CONSTRAINT tap_types_built_in_check CHECK (shivir_id IS NOT NULL OR position IS NOT NULL),
    ADD CONSTRAINT tap_types_length_check CHECK (char_length(name_en) <= 40 AND char_length(name_hi) <= 40);
CREATE UNIQUE INDEX tap_types_name_idx ON tap_types (shivir_id, lower(name_en)) WHERE shivir_id IS NOT NULL;
UPDATE tap_types SET name_hinglish = 'Ekasan' WHERE code = 'ekasana';

CREATE TABLE hidden_tap_types (
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    code text NOT NULL REFERENCES tap_types (code) ON DELETE CASCADE,
    PRIMARY KEY (shivir_id, code)
);

-- Off while empty. Marks from before it was turned on never cause a notice.
ALTER TABLE shivirs ADD COLUMN absence_notices_since timestamptz;

ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check
    CHECK (kind IN ('new', 'quiz', 'live', 'notice', 'event', 'absence', 'absence_fix'));

-- Down Migration

DELETE FROM reminder_deliveries WHERE kind IN ('absence', 'absence_fix');
ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check CHECK (kind IN ('new', 'quiz', 'live', 'notice', 'event'));
ALTER TABLE shivirs DROP COLUMN absence_notices_since;
DROP TABLE hidden_tap_types;
-- The older tables only know the built-in entries, so records of a Shivir's own entries go.
DELETE FROM tap_marks m WHERE EXISTS (
    SELECT 1 FROM tap_changes c JOIN tap_types t ON t.code IN (c.status, c.previous_status)
    WHERE t.shivir_id IS NOT NULL AND c.shivir_id = m.shivir_id AND c.event_date = m.event_date AND c.child_id = m.child_id
) OR m.status IN (SELECT code FROM tap_types WHERE shivir_id IS NOT NULL);
DELETE FROM tap_types WHERE shivir_id IS NOT NULL;
ALTER TABLE tap_types
    DROP CONSTRAINT tap_types_length_check, DROP CONSTRAINT tap_types_built_in_check,
    DROP COLUMN name_hinglish, DROP COLUMN shivir_id,
    ALTER COLUMN position SET NOT NULL,
    ADD CONSTRAINT tap_types_position_key UNIQUE (position);
DROP INDEX children_group_idx;
ALTER TABLE children DROP CONSTRAINT children_group_fkey, DROP COLUMN group_id;
DROP TABLE child_groups;
