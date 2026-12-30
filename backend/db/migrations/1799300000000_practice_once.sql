-- Up Migration

-- A practice result sent again after a lost connection is counted once.
ALTER TABLE companion_days ADD COLUMN practice_ids uuid[] NOT NULL DEFAULT '{}';

-- Down Migration

ALTER TABLE companion_days DROP COLUMN practice_ids;
