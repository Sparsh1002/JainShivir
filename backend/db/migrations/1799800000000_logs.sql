-- Up Migration

-- The request that caused an entry, so one problem can be followed through all records.
ALTER TABLE audit_events ADD COLUMN request_id uuid;
CREATE INDEX audit_events_request_idx ON audit_events (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX audit_events_account_idx ON audit_events (account_id, id DESC) WHERE account_id IS NOT NULL;

-- Entries are only ever added. The person is taken out when an account is deleted, and an entry can be removed after a year.
CREATE FUNCTION keep_audit_events() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.account_id IS NULL AND to_jsonb(NEW) - 'account_id' = to_jsonb(OLD) - 'account_id' THEN RETURN NEW; END IF;
    IF TG_OP = 'DELETE' AND OLD.at < now() - interval '365 days' THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'Audit entries cannot be changed or removed.' USING ERRCODE = 'insufficient_privilege';
END $$;
CREATE TRIGGER audit_events_keep BEFORE UPDATE OR DELETE ON audit_events FOR EACH ROW EXECUTE FUNCTION keep_audit_events();
CREATE TRIGGER audit_events_keep_all BEFORE TRUNCATE ON audit_events FOR EACH STATEMENT EXECUTE FUNCTION keep_audit_events();

-- Usage and technical records live in their own schema. The database checks run in a schema of their own, and there everything stays together.
SELECT set_config('shivir.home', current_schema(), true);
DO $$
BEGIN
    IF current_schema() = 'public' THEN
        CREATE SCHEMA logs;
        PERFORM set_config('search_path', 'logs, public', true);
    END IF;
END $$;

-- What grown-ups did in the app, for 90 days. Children, and everyone whose age is not known, are only counted in usage_daily.
CREATE TABLE usage_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL,
    event text NOT NULL CHECK (event ~ '^[a-z_]{1,40}$'),
    props jsonb NOT NULL CHECK (length(props::text) <= 200),
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    version text CHECK (length(version) <= 40)
);
CREATE INDEX usage_events_at_idx ON usage_events (at);
CREATE INDEX usage_events_account_idx ON usage_events (account_id, at DESC);

-- How often something happened on a day in India. Never says who.
CREATE TABLE usage_daily (
    day date NOT NULL,
    event text NOT NULL CHECK (event ~ '^[a-z_]{1,40}$'),
    props jsonb NOT NULL CHECK (length(props::text) <= 200),
    count bigint NOT NULL CHECK (count > 0),
    PRIMARY KEY (day, event, props)
);

-- A phone sends a batch again when the answer got lost. It is counted once.
CREATE TABLE usage_batches (
    id uuid PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX usage_batches_at_idx ON usage_batches (at);

-- What went wrong, was refused, or was slow. The first few of the same fault in an hour have their own row. One more row counts the rest.
CREATE TABLE technical_records (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL,
    source text NOT NULL CHECK (source IN ('server', 'service', 'browser')),
    kind text NOT NULL CHECK (kind IN ('error', 'slow', 'refused', 'sign_in_failed')),
    fault text NOT NULL CHECK (fault ~ '^[0-9a-f]{16}$'),
    counted_hour timestamptz,
    repeats integer NOT NULL DEFAULT 1 CHECK (repeats > 0),
    request_id uuid,
    route text CHECK (length(route) <= 120),
    status smallint,
    duration_ms integer,
    account_id uuid REFERENCES accounts (id) ON DELETE SET NULL,
    network text CHECK (length(network) <= 45),
    version text CHECK (length(version) <= 40),
    page text CHECK (length(page) <= 40),
    browser text CHECK (length(browser) <= 20),
    message text CHECK (length(message) <= 300),
    stack text CHECK (length(stack) <= 2000)
);
CREATE INDEX technical_records_at_idx ON technical_records (at);
CREATE INDEX technical_records_request_idx ON technical_records (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX technical_records_account_idx ON technical_records (account_id, at DESC) WHERE account_id IS NOT NULL;
CREATE UNIQUE INDEX technical_records_counted_idx ON technical_records (fault, counted_hour) WHERE counted_hour IS NOT NULL;

SELECT set_config('search_path', quote_ident(current_setting('shivir.home')), true);

-- Down Migration

DO $$
DECLARE home text := CASE WHEN current_schema() = 'public' THEN 'logs' ELSE current_schema() END;
BEGIN
    EXECUTE format('DROP TABLE %1$I.technical_records, %1$I.usage_batches, %1$I.usage_daily, %1$I.usage_events', home);
    IF home = 'logs' THEN DROP SCHEMA logs; END IF;
END $$;
DROP TRIGGER audit_events_keep_all ON audit_events;
DROP TRIGGER audit_events_keep ON audit_events;
DROP FUNCTION keep_audit_events();
DROP INDEX audit_events_account_idx;
DROP INDEX audit_events_request_idx;
ALTER TABLE audit_events DROP COLUMN request_id;
