-- Up Migration

-- The original text stays in its own columns. Translations hold the other languages, keyed by language.
ALTER TABLE quizzes
    ADD COLUMN language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'hinglish')),
    ADD COLUMN translations jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(translations) = 'object'),
    ADD COLUMN published_at timestamptz;
UPDATE quizzes SET published_at = created_at WHERE status = 'published';
ALTER TABLE quiz_questions
    ADD COLUMN translations jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(translations) = 'object');

CREATE TABLE quiz_registrations (
    quiz_id uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    registered_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (quiz_id, account_id)
);
CREATE INDEX quiz_registrations_account_idx ON quiz_registrations (account_id);

-- How long an answer took, so staff can notice players who answer faster than anyone can read.
ALTER TABLE quiz_answers ADD COLUMN answer_ms integer;
ALTER TABLE live_answers ADD COLUMN answer_ms integer;

-- A host can remove a player from the lobby. They cannot come back into that session.
CREATE TABLE live_removals (
    session_id uuid NOT NULL REFERENCES live_sessions (id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    PRIMARY KEY (session_id, account_id)
);

ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check CHECK (kind IN ('new', 'quiz', 'live'));

-- AI use is counted in windows that start with the first message, instead of by calendar day.
CREATE TABLE companion_usage (
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('chat', 'staff')),
    window_started_at timestamptz NOT NULL DEFAULT now(),
    used integer NOT NULL CHECK (used > 0),
    PRIMARY KEY (account_id, kind)
);
ALTER TABLE companion_days DROP COLUMN ai_requests;

-- Down Migration

ALTER TABLE companion_days ADD COLUMN ai_requests integer NOT NULL DEFAULT 0;
DROP TABLE companion_usage;
DELETE FROM reminder_deliveries WHERE kind = 'new';
ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check CHECK (kind IN ('quiz', 'live'));
DROP TABLE live_removals;
ALTER TABLE live_answers DROP COLUMN answer_ms;
ALTER TABLE quiz_answers DROP COLUMN answer_ms;
DROP TABLE quiz_registrations;
ALTER TABLE quiz_questions DROP COLUMN translations;
ALTER TABLE quizzes DROP COLUMN published_at, DROP COLUMN translations, DROP COLUMN language;
