-- Up Migration
-- Central admin (below super), platform quiz/library admins, merge organizer into shivir_admin,
-- fold live_host into quiz admin (platform table). Parent memberships are left untouched.

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

CREATE TABLE platform_central_admins (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform_quiz_admins (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform_library_admins (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Platform-wide grants (Central / Quiz / Library). Shivir-scoped history stays in staff_role_changes.
CREATE TABLE platform_role_changes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    assigned_to uuid NOT NULL,
    changed_by uuid NOT NULL,
    role text NOT NULL CHECK (role IN ('central_admin', 'quiz_admin', 'library_admin')),
    action text NOT NULL CHECK (action IN ('grant', 'revoke')),
    changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX platform_role_changes_recent ON platform_role_changes (changed_at DESC, id DESC);

-- Every organizer becomes a Shivir admin (combined role). Keep parent rows.
INSERT INTO memberships (shivir_id, account_id, role)
SELECT shivir_id, account_id, 'shivir_admin' FROM memberships WHERE role = 'organizer'
ON CONFLICT (shivir_id, account_id, role) DO NOTHING;

INSERT INTO platform_quiz_admins (account_id)
SELECT DISTINCT account_id FROM memberships WHERE role IN ('quiz_admin', 'live_host')
ON CONFLICT (account_id) DO NOTHING;

DELETE FROM memberships WHERE role IN ('organizer', 'quiz_admin', 'live_host');

ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('parent', 'shivir_admin'));

-- Keep historical staff_role_changes values readable; new grants only write allowed roles.
ALTER TABLE staff_role_changes DROP CONSTRAINT staff_role_changes_role_check;
ALTER TABLE staff_role_changes ADD CONSTRAINT staff_role_changes_role_check
    CHECK (role IN ('organizer', 'shivir_admin', 'quiz_admin', 'live_host'));

-- Shared library catalog (global items have no shivir_id); camp flyers keep a shivir_id.
ALTER TABLE library_documents ALTER COLUMN shivir_id DROP NOT NULL;

-- The extension may live outside the schema being migrated, so name its operator class in full.
DO $$ BEGIN
    EXECUTE format('CREATE INDEX IF NOT EXISTS accounts_display_name_trgm ON accounts USING gin (display_name %s.gin_trgm_ops)',
        (SELECT extnamespace::regnamespace FROM pg_extension WHERE extname = 'pg_trgm'));
END $$;

-- Down Migration
DROP INDEX IF EXISTS accounts_display_name_trgm;
-- Global library rows (null shivir_id) are removed so NOT NULL can return.
DELETE FROM library_documents WHERE shivir_id IS NULL;
ALTER TABLE library_documents ALTER COLUMN shivir_id SET NOT NULL;

ALTER TABLE staff_role_changes DROP CONSTRAINT staff_role_changes_role_check;
ALTER TABLE staff_role_changes ADD CONSTRAINT staff_role_changes_role_check
    CHECK (role IN ('organizer', 'shivir_admin', 'quiz_admin', 'live_host'));

-- Cannot recreate deleted organizer / quiz / live memberships. shivir_admin rows remain.
ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('organizer', 'parent', 'shivir_admin', 'quiz_admin', 'live_host'));

DROP TABLE platform_role_changes;
DROP TABLE platform_library_admins;
DROP TABLE platform_quiz_admins;
DROP TABLE platform_central_admins;
