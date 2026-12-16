-- Up Migration

CREATE TABLE parent_invitations (
    code_hash bytea PRIMARY KEY CHECK (octet_length(code_hash) = 32),
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    parent_email text NOT NULL CHECK (parent_email = lower(btrim(parent_email)) AND parent_email <> ''),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
    claimed_at timestamptz,
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);

CREATE INDEX parent_invitations_child_idx ON parent_invitations (shivir_id, child_id);
CREATE INDEX parent_child_links_by_account_idx ON parent_child_links (parent_account_id, shivir_id);

-- Down Migration

DROP INDEX parent_child_links_by_account_idx;
DROP TABLE parent_invitations;
