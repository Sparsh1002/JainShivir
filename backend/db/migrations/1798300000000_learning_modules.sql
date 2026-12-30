-- Up Migration

ALTER TABLE shivirs
    ADD COLUMN place text CHECK (place IS NULL OR btrim(place) <> ''),
    ADD COLUMN starts_on date,
    ADD COLUMN ends_on date,
    ADD COLUMN archived_at timestamptz,
    ADD CONSTRAINT shivirs_dates_check CHECK (ends_on IS NULL OR (starts_on IS NOT NULL AND ends_on >= starts_on));

CREATE TABLE shivir_changes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    shivir_id uuid NOT NULL,
    changed_by uuid NOT NULL,
    action text NOT NULL CHECK (action IN ('create', 'edit', 'archive', 'restore')),
    details jsonb NOT NULL,
    changed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check
    CHECK (role IN ('organizer', 'parent', 'shivir_admin', 'quiz_admin', 'live_host'));
ALTER TABLE staff_role_changes DROP CONSTRAINT staff_role_changes_role_check;
ALTER TABLE staff_role_changes ADD CONSTRAINT staff_role_changes_role_check
    CHECK (role IN ('organizer', 'shivir_admin', 'quiz_admin', 'live_host'));

-- Staff writes read this view, so an archived Shivir becomes read-only everywhere.
CREATE VIEW active_memberships AS
    SELECT m.shivir_id, m.account_id, m.role FROM memberships m
    WHERE EXISTS (SELECT 1 FROM shivirs s WHERE s.id = m.shivir_id AND s.archived_at IS NULL);

CREATE TABLE library_documents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    title text NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL DEFAULT '',
    language text NOT NULL CHECK (language IN ('en', 'hi', 'gu', 'pra', 'sa')),
    category text NOT NULL CHECK (category IN ('sutra', 'stavan', 'story', 'lesson', 'other')),
    file_size integer NOT NULL CHECK (file_size > 0),
    published_at timestamptz,
    published_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    uploaded_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX library_documents_published_idx ON library_documents (published_at DESC) WHERE published_at IS NOT NULL;

-- Kept apart so listing documents never reads file contents.
CREATE TABLE library_files (
    document_id uuid PRIMARY KEY REFERENCES library_documents (id) ON DELETE CASCADE,
    content bytea NOT NULL
);

CREATE TABLE quizzes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid NOT NULL REFERENCES shivirs (id) ON DELETE CASCADE,
    mode text NOT NULL CHECK (mode IN ('scheduled', 'live')),
    title text NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL DEFAULT '',
    audience text NOT NULL CHECK (audience IN ('shivir', 'everyone')),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
    opens_at timestamptz NOT NULL,
    closes_at timestamptz,
    seconds_per_question smallint NOT NULL CHECK (seconds_per_question BETWEEN 5 AND 120),
    lives smallint NOT NULL DEFAULT 1 CHECK (lives BETWEEN 1 AND 3),
    lifeline boolean NOT NULL DEFAULT true,
    revision integer NOT NULL DEFAULT 1,
    created_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((mode = 'live') = (closes_at IS NULL)),
    CHECK (closes_at IS NULL OR closes_at > opens_at)
);
CREATE INDEX quizzes_schedule_idx ON quizzes (opens_at) WHERE status = 'published';

CREATE TABLE quiz_questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    position smallint NOT NULL CHECK (position >= 0),
    prompt text NOT NULL CHECK (btrim(prompt) <> ''),
    options text[] NOT NULL CHECK (cardinality(options) BETWEEN 2 AND 4),
    correct_option smallint NOT NULL,
    explanation text NOT NULL DEFAULT '',
    UNIQUE (quiz_id, position),
    CHECK (correct_option >= 0 AND correct_option < cardinality(options))
);

CREATE TABLE quiz_attempts (
    quiz_id uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    position smallint NOT NULL DEFAULT 0,
    question_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    finished_at timestamptz,
    PRIMARY KEY (quiz_id, account_id)
);

CREATE TABLE quiz_answers (
    quiz_id uuid NOT NULL,
    account_id uuid NOT NULL,
    question_id uuid NOT NULL REFERENCES quiz_questions (id) ON DELETE CASCADE,
    option smallint NOT NULL,
    correct boolean NOT NULL,
    points smallint NOT NULL,
    PRIMARY KEY (quiz_id, account_id, question_id),
    FOREIGN KEY (quiz_id, account_id) REFERENCES quiz_attempts (quiz_id, account_id) ON DELETE CASCADE
);

CREATE TABLE live_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id uuid NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    code text NOT NULL CHECK (code ~ '^[0-9]{6}$'),
    host_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'question', 'reveal', 'finished', 'cancelled')),
    position smallint NOT NULL DEFAULT -1,
    phase_started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    phase_ends_at timestamptz,
    round_spared boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((status = 'question') = (phase_ends_at IS NOT NULL))
);
CREATE UNIQUE INDEX live_sessions_code_idx ON live_sessions (code) WHERE status IN ('lobby', 'question', 'reveal');
CREATE UNIQUE INDEX live_sessions_quiz_idx ON live_sessions (quiz_id) WHERE status IN ('lobby', 'question', 'reveal');

CREATE TABLE live_players (
    session_id uuid NOT NULL REFERENCES live_sessions (id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    alias text NOT NULL CHECK (btrim(alias) <> ''),
    lives smallint NOT NULL CHECK (lives >= 0),
    score integer NOT NULL DEFAULT 0,
    eliminated_position smallint,
    lifeline_question_id uuid,
    PRIMARY KEY (session_id, account_id)
);

CREATE TABLE live_answers (
    session_id uuid NOT NULL,
    question_id uuid NOT NULL REFERENCES quiz_questions (id) ON DELETE CASCADE,
    account_id uuid NOT NULL,
    option smallint NOT NULL,
    correct boolean NOT NULL,
    points smallint NOT NULL,
    PRIMARY KEY (session_id, question_id, account_id),
    FOREIGN KEY (session_id, account_id) REFERENCES live_players (session_id, account_id) ON DELETE CASCADE
);

CREATE TABLE push_subscriptions (
    endpoint text PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    p256dh text NOT NULL,
    auth text NOT NULL,
    locale text NOT NULL CHECK (locale IN ('en', 'hi', 'hinglish')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_account_idx ON push_subscriptions (account_id);

CREATE TABLE reminder_deliveries (
    kind text NOT NULL CHECK (kind IN ('quiz', 'live')),
    subject_id uuid NOT NULL,
    endpoint text NOT NULL REFERENCES push_subscriptions (endpoint) ON DELETE CASCADE,
    sent_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (kind, subject_id, endpoint)
);

-- Down Migration

DROP TABLE reminder_deliveries;
DROP TABLE push_subscriptions;
DROP TABLE live_answers;
DROP TABLE live_players;
DROP TABLE live_sessions;
DROP TABLE quiz_answers;
DROP TABLE quiz_attempts;
DROP TABLE quiz_questions;
DROP TABLE quizzes;
DROP TABLE library_files;
DROP TABLE library_documents;
DROP VIEW active_memberships;
DELETE FROM staff_role_changes WHERE role IN ('quiz_admin', 'live_host');
ALTER TABLE staff_role_changes DROP CONSTRAINT staff_role_changes_role_check;
ALTER TABLE staff_role_changes ADD CONSTRAINT staff_role_changes_role_check CHECK (role IN ('organizer', 'shivir_admin'));
DELETE FROM memberships WHERE role IN ('quiz_admin', 'live_host');
ALTER TABLE memberships DROP CONSTRAINT memberships_role_check;
ALTER TABLE memberships ADD CONSTRAINT memberships_role_check CHECK (role IN ('organizer', 'parent', 'shivir_admin'));
DROP TABLE shivir_changes;
ALTER TABLE shivirs DROP CONSTRAINT shivirs_dates_check,
    DROP COLUMN archived_at, DROP COLUMN ends_on, DROP COLUMN starts_on, DROP COLUMN place;
