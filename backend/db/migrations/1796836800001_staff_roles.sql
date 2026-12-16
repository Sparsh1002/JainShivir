-- Up Migration

ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check CHECK (role IN ('organizer', 'parent', 'shivir_admin'));

CREATE TABLE platform_super_admins (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff_role_changes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shivir_id uuid NOT NULL,
    assigned_to uuid NOT NULL,
    changed_by uuid NOT NULL,
    role text NOT NULL CHECK (role IN ('organizer', 'shivir_admin')),
    action text NOT NULL CHECK (action IN ('grant', 'revoke')),
    changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX staff_role_changes_by_shivir ON staff_role_changes (shivir_id, changed_at DESC);

-- Down Migration

DROP TABLE staff_role_changes;
DROP TABLE platform_super_admins;
ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check CHECK (role IN ('organizer', 'parent'));
