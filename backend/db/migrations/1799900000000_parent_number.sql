-- Up Migration

-- Asked only when two children share a name and a parent's number, so staff can tell them apart.
ALTER TABLE children ADD COLUMN birth_date date;

-- Whom parents can call. Empty until the Shivir's admin chooses to show someone.
ALTER TABLE shivirs
    ADD COLUMN contact_name text CHECK (btrim(contact_name) <> '' AND char_length(contact_name) <= 80),
    ADD COLUMN contact_phone text CHECK (contact_phone ~ '^[+][1-9][0-9]{7,14}$'),
    ADD CONSTRAINT shivirs_contact_check CHECK ((contact_name IS NULL) = (contact_phone IS NULL));

-- "This is not my child." The child stays hidden for this account, whatever number is saved, until staff confirm the number again.
CREATE TABLE refused_child_links (
    shivir_id uuid NOT NULL,
    child_id uuid NOT NULL,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    refused_at timestamptz NOT NULL DEFAULT now(),
    -- When staff looked at it. Until then the child is marked on their list.
    checked_at timestamptz,
    PRIMARY KEY (shivir_id, child_id, account_id),
    FOREIGN KEY (shivir_id, child_id) REFERENCES children (shivir_id, id) ON DELETE CASCADE
);
CREATE INDEX refused_child_links_account_idx ON refused_child_links (account_id);

-- A child cannot be registered twice with the same name and number in one Shivir. Brothers and sisters share a number, so the number alone is never unique.
-- The name and birth date are copied here by the triggers below, because one index cannot reach over two tables.
-- "copy" is above 1 only for children who were already there twice when this was added.
ALTER TABLE child_parent_phone_access
    ADD COLUMN name_key text,
    ADD COLUMN birth_date date,
    ADD COLUMN copy smallint NOT NULL DEFAULT 1,
    -- A saved number no longer runs out. The old dates stay as they were and are not read any more.
    ALTER COLUMN expires_at DROP NOT NULL,
    ALTER COLUMN expires_at DROP DEFAULT;

UPDATE child_parent_phone_access p SET name_key = k.name_key, copy = k.copy
FROM (
    SELECT shivir_id, child_id, name_key, row_number() OVER (PARTITION BY shivir_id, phone, name_key ORDER BY created_at, child_id) AS copy
    FROM (
        SELECT a.shivir_id, a.child_id, a.phone, c.created_at, lower(btrim(regexp_replace(normalize(c.display_name, NFC), '[[:space:]]+', ' ', 'g'))) AS name_key
        FROM child_parent_phone_access a JOIN children c ON c.shivir_id = a.shivir_id AND c.id = a.child_id
    ) named
) k WHERE k.shivir_id = p.shivir_id AND k.child_id = p.child_id;

ALTER TABLE child_parent_phone_access ALTER COLUMN name_key SET NOT NULL;
DROP INDEX child_parent_phone_pending_idx;
-- Starts with the number, so it also finds a parent's children at sign-in.
CREATE UNIQUE INDEX child_parent_phone_once_idx ON child_parent_phone_access (phone, shivir_id, name_key, birth_date, copy) NULLS NOT DISTINCT;

CREATE FUNCTION child_phone_copy_name() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    SELECT lower(btrim(regexp_replace(normalize(c.display_name, NFC), '[[:space:]]+', ' ', 'g'))), c.birth_date INTO NEW.name_key, NEW.birth_date
    FROM children c WHERE c.shivir_id = NEW.shivir_id AND c.id = NEW.child_id;
    -- An unknown child is refused by the foreign key, with its own clear message.
    NEW.name_key := COALESCE(NEW.name_key, '');
    RETURN NEW;
END $$;
CREATE TRIGGER child_phone_copy_name BEFORE INSERT ON child_parent_phone_access FOR EACH ROW EXECUTE FUNCTION child_phone_copy_name();

CREATE FUNCTION child_phone_follow_name() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE child_parent_phone_access
    SET name_key = lower(btrim(regexp_replace(normalize(NEW.display_name, NFC), '[[:space:]]+', ' ', 'g'))), birth_date = NEW.birth_date
    WHERE shivir_id = NEW.shivir_id AND child_id = NEW.id;
    RETURN NULL;
END $$;
CREATE TRIGGER child_phone_follow_name AFTER UPDATE OF display_name, birth_date ON children FOR EACH ROW EXECUTE FUNCTION child_phone_follow_name();

-- Who may see a child: an account whose verified number is the one saved for the child, and people who were linked by a code in the past.
-- It is worked out on every read. So the order of registering and signing in never matters, and a corrected number changes access at once.
CREATE OR REPLACE VIEW effective_parent_child_links AS
SELECT l.shivir_id, l.child_id, l.parent_account_id FROM parent_child_links l
WHERE NOT EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = l.shivir_id AND r.child_id = l.child_id AND r.account_id = l.parent_account_id)
UNION ALL
SELECT p.shivir_id, p.child_id, i.account_id
FROM child_parent_phone_access p JOIN auth_phone_identities i ON i.phone = p.phone
WHERE NOT EXISTS (SELECT 1 FROM parent_child_links l WHERE l.shivir_id = p.shivir_id AND l.child_id = p.child_id AND l.parent_account_id = i.account_id)
    AND NOT EXISTS (SELECT 1 FROM refused_child_links r WHERE r.shivir_id = p.shivir_id AND r.child_id = p.child_id AND r.account_id = i.account_id);

-- From now on this column only notes that the link was written to the activity log. Links that already work are not new.
UPDATE child_parent_phone_access p SET parent_account_id = i.account_id
FROM auth_phone_identities i WHERE i.phone = p.phone AND p.parent_account_id IS DISTINCT FROM i.account_id;

-- Down Migration

CREATE OR REPLACE VIEW effective_parent_child_links AS
SELECT shivir_id, child_id, parent_account_id FROM parent_child_links
UNION ALL
SELECT p.shivir_id, p.child_id, p.parent_account_id
FROM child_parent_phone_access p
JOIN auth_phone_identities i ON i.phone = p.phone AND i.account_id = p.parent_account_id
WHERE NOT EXISTS (
    SELECT 1 FROM parent_child_links l WHERE l.shivir_id = p.shivir_id
      AND l.child_id = p.child_id AND l.parent_account_id = p.parent_account_id
);
-- The older view does not know refusals, so a refused child must not come back through it.
DELETE FROM child_parent_phone_access p USING refused_child_links r, auth_phone_identities i
WHERE r.shivir_id = p.shivir_id AND r.child_id = p.child_id AND i.account_id = r.account_id AND i.phone = p.phone;
DROP TRIGGER child_phone_follow_name ON children;
DROP TRIGGER child_phone_copy_name ON child_parent_phone_access;
DROP FUNCTION child_phone_follow_name();
DROP FUNCTION child_phone_copy_name();
DROP INDEX child_parent_phone_once_idx;
UPDATE child_parent_phone_access SET expires_at = now() + interval '30 days' WHERE expires_at IS NULL;
ALTER TABLE child_parent_phone_access
    DROP COLUMN copy, DROP COLUMN birth_date, DROP COLUMN name_key,
    ALTER COLUMN expires_at SET DEFAULT (now() + interval '30 days'),
    ALTER COLUMN expires_at SET NOT NULL;
CREATE INDEX child_parent_phone_pending_idx ON child_parent_phone_access (phone, expires_at) WHERE parent_account_id IS NULL;
DROP TABLE refused_child_links;
ALTER TABLE shivirs DROP CONSTRAINT shivirs_contact_check, DROP COLUMN contact_phone, DROP COLUMN contact_name;
ALTER TABLE children DROP COLUMN birth_date;
