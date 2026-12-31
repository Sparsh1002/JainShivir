-- Up Migration

-- Whether it worked, and for a role change which role was given or taken. Both are fixed codes, never typed text.
-- Adding columns does not fire the triggers that keep entries from being changed.
ALTER TABLE audit_events
    ADD COLUMN outcome text NOT NULL DEFAULT 'success' CHECK (outcome IN ('success', 'denied', 'failed')),
    ADD COLUMN detail text CHECK (detail ~ '^(grant|revoke):[a-z_]{1,30}$');

-- For the filters of the activity log.
CREATE INDEX audit_events_action_idx ON audit_events (action, id DESC);
CREATE INDEX audit_events_problem_idx ON audit_events (id DESC) WHERE outcome <> 'success';
CREATE INDEX audit_events_subject_idx ON audit_events (subject_id) WHERE subject_id IS NOT NULL;

-- Down Migration
DROP INDEX audit_events_subject_idx;
DROP INDEX audit_events_problem_idx;
DROP INDEX audit_events_action_idx;
ALTER TABLE audit_events DROP COLUMN detail, DROP COLUMN outcome;
