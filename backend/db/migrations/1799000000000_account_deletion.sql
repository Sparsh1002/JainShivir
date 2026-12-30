-- Up Migration

-- People can delete their own account. What a Shivir still needs stays, without the person.
ALTER TABLE child_parent_phone_access ALTER COLUMN recorded_by DROP NOT NULL,
    DROP CONSTRAINT child_parent_phone_access_recorded_by_fkey,
    ADD CONSTRAINT child_parent_phone_access_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES accounts (id) ON DELETE SET NULL;

-- Everyone else's live results outlive the host.
ALTER TABLE live_sessions ALTER COLUMN host_id DROP NOT NULL,
    DROP CONSTRAINT live_sessions_host_id_fkey,
    ADD CONSTRAINT live_sessions_host_id_fkey FOREIGN KEY (host_id) REFERENCES accounts (id) ON DELETE SET NULL;

-- These histories kept plain ids, which would still point at a deleted person.
ALTER TABLE staff_role_changes ALTER COLUMN assigned_to DROP NOT NULL, ALTER COLUMN changed_by DROP NOT NULL;
ALTER TABLE shivir_changes ALTER COLUMN changed_by DROP NOT NULL;
UPDATE staff_role_changes SET assigned_to = NULL WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = assigned_to);
UPDATE staff_role_changes SET changed_by = NULL WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = changed_by);
UPDATE shivir_changes SET changed_by = NULL WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE id = changed_by);
ALTER TABLE staff_role_changes
    ADD CONSTRAINT staff_role_changes_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES accounts (id) ON DELETE SET NULL,
    ADD CONSTRAINT staff_role_changes_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES accounts (id) ON DELETE SET NULL;
ALTER TABLE shivir_changes
    ADD CONSTRAINT shivir_changes_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES accounts (id) ON DELETE SET NULL;

-- Down Migration

-- The older tables cannot hold a record without a person, so those records go.
ALTER TABLE shivir_changes DROP CONSTRAINT shivir_changes_changed_by_fkey;
ALTER TABLE staff_role_changes DROP CONSTRAINT staff_role_changes_changed_by_fkey, DROP CONSTRAINT staff_role_changes_assigned_to_fkey;
DELETE FROM shivir_changes WHERE changed_by IS NULL;
DELETE FROM staff_role_changes WHERE assigned_to IS NULL OR changed_by IS NULL;
DELETE FROM live_sessions WHERE host_id IS NULL;
DELETE FROM child_parent_phone_access WHERE recorded_by IS NULL;
ALTER TABLE shivir_changes ALTER COLUMN changed_by SET NOT NULL;
ALTER TABLE staff_role_changes ALTER COLUMN assigned_to SET NOT NULL, ALTER COLUMN changed_by SET NOT NULL;
ALTER TABLE live_sessions ALTER COLUMN host_id SET NOT NULL,
    DROP CONSTRAINT live_sessions_host_id_fkey,
    ADD CONSTRAINT live_sessions_host_id_fkey FOREIGN KEY (host_id) REFERENCES accounts (id) ON DELETE CASCADE;
ALTER TABLE child_parent_phone_access ALTER COLUMN recorded_by SET NOT NULL,
    DROP CONSTRAINT child_parent_phone_access_recorded_by_fkey,
    ADD CONSTRAINT child_parent_phone_access_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES accounts (id) ON DELETE RESTRICT;
