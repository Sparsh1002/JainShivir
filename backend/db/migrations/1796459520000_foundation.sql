-- Up Migration

CREATE TABLE shivirs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name text NOT NULL CHECK (btrim(name) <> ''),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('organizer', 'parent')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (shivir_id, account_id, role)
);

CREATE INDEX memberships_account_idx ON memberships (account_id, shivir_id);

CREATE TABLE children (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (shivir_id, id)
);

CREATE TABLE parent_child_links (
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    parent_account_id uuid NOT NULL,
    parent_role text GENERATED ALWAYS AS ('parent'::text) STORED,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (shivir_id, child_id, parent_account_id),
    CONSTRAINT parent_child_same_shivir_fk
        FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE,
    CONSTRAINT parent_child_parent_membership_fk
        FOREIGN KEY (shivir_id, parent_account_id, parent_role)
        REFERENCES memberships (shivir_id, account_id, role) ON DELETE CASCADE
);

CREATE INDEX parent_child_links_parent_idx ON parent_child_links (shivir_id, parent_account_id);

-- Down Migration

DROP TABLE parent_child_links;
DROP TABLE children;
DROP TABLE memberships;
DROP TABLE accounts;
DROP TABLE shivirs;
