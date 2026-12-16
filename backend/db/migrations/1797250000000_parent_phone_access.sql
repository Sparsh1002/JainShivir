-- Up Migration

ALTER TABLE accounts ADD COLUMN birth_date date;
ALTER TABLE auth_otp_challenges ADD COLUMN registration_birth_date date;

CREATE TABLE child_parent_phone_access (
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    phone text NOT NULL CHECK (phone ~ '^[+][1-9][0-9]{7,14}$'),
    recorded_by uuid NOT NULL REFERENCES accounts (id) ON DELETE RESTRICT,
    expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
    parent_account_id uuid REFERENCES accounts (id) ON DELETE CASCADE,
    PRIMARY KEY (shivir_id, child_id),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);

CREATE INDEX child_parent_phone_pending_idx ON child_parent_phone_access (phone, expires_at) WHERE parent_account_id IS NULL;
CREATE INDEX child_parent_phone_account_idx ON child_parent_phone_access (parent_account_id);

CREATE VIEW effective_parent_child_links AS
SELECT shivir_id, child_id, parent_account_id FROM parent_child_links
UNION ALL
SELECT p.shivir_id, p.child_id, p.parent_account_id
FROM child_parent_phone_access p
JOIN auth_phone_identities i ON i.phone = p.phone AND i.account_id = p.parent_account_id
WHERE NOT EXISTS (
    SELECT 1 FROM parent_child_links l WHERE l.shivir_id = p.shivir_id
      AND l.child_id = p.child_id AND l.parent_account_id = p.parent_account_id
);

-- Down Migration

DROP VIEW effective_parent_child_links;
DROP TABLE child_parent_phone_access;
DELETE FROM auth_otp_challenges WHERE channel = 'phone' AND registration_name IS NOT NULL;
ALTER TABLE auth_otp_challenges DROP COLUMN registration_birth_date;
ALTER TABLE accounts DROP COLUMN birth_date;
