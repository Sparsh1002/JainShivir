-- Up Migration

-- Library items can be a PDF, an uploaded video, or a YouTube link.
ALTER TABLE library_documents
    ADD COLUMN kind text NOT NULL DEFAULT 'pdf' CHECK (kind IN ('pdf', 'video', 'youtube')),
    ADD COLUMN content_type text NOT NULL DEFAULT 'application/pdf',
    ADD COLUMN video_id text CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
    ADD CONSTRAINT library_documents_youtube_check CHECK ((kind = 'youtube') = (video_id IS NOT NULL));
ALTER TABLE library_documents DROP CONSTRAINT library_documents_file_size_check;
ALTER TABLE library_documents ADD CONSTRAINT library_documents_file_size_check CHECK (file_size > 0 OR kind = 'youtube');
-- Uncompressed, so a video player can read a small part without loading the whole file.
ALTER TABLE library_files ALTER COLUMN content SET STORAGE EXTERNAL;

ALTER TABLE quizzes
    ADD COLUMN pass_percent smallint CHECK (pass_percent BETWEEN 1 AND 100),
    ADD COLUMN shuffle_questions boolean NOT NULL DEFAULT false,
    ADD COLUMN show_score boolean NOT NULL DEFAULT false,
    ADD COLUMN show_leaderboard boolean NOT NULL DEFAULT true;
ALTER TABLE quiz_attempts ADD COLUMN started_at timestamptz;
ALTER TABLE quiz_attempts ALTER COLUMN started_at SET DEFAULT clock_timestamp();
CREATE INDEX quiz_attempts_account_idx ON quiz_attempts (account_id);
CREATE INDEX live_players_account_idx ON live_players (account_id);
ALTER TABLE accounts ADD COLUMN on_leaderboard boolean NOT NULL DEFAULT true;

-- A notice without a Shivir is for everyone.
CREATE TABLE notices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shivir_id uuid REFERENCES shivirs (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('info', 'event', 'urgent')),
    title text NOT NULL CHECK (btrim(title) <> ''),
    body text NOT NULL DEFAULT '',
    event_at timestamptz,
    publish_at timestamptz NOT NULL DEFAULT now(),
    created_by uuid REFERENCES accounts (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((kind = 'event') = (event_at IS NOT NULL))
);
CREATE INDEX notices_publish_idx ON notices (publish_at DESC);

-- A daily reminder each person sets for themselves, in minutes after midnight in their own time zone.
CREATE TABLE personal_reminders (
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('navkar', 'samayik', 'swadhyay', 'chauvihar', 'pratikraman')),
    minute smallint NOT NULL CHECK (minute BETWEEN 0 AND 1439),
    timezone text NOT NULL,
    last_sent_on date,
    PRIMARY KEY (account_id, kind)
);

ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check CHECK (kind IN ('new', 'quiz', 'live', 'notice', 'event'));

-- Who did what, and when. Never what they typed.
CREATE TABLE audit_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT now(),
    account_id uuid REFERENCES accounts (id) ON DELETE SET NULL,
    shivir_id uuid,
    action text NOT NULL,
    subject_id uuid
);
CREATE INDEX audit_events_shivir_idx ON audit_events (shivir_id, id DESC);
CREATE INDEX audit_events_at_idx ON audit_events (at);

-- Down Migration

DROP TABLE audit_events;
DELETE FROM reminder_deliveries WHERE kind IN ('notice', 'event');
ALTER TABLE reminder_deliveries DROP CONSTRAINT reminder_deliveries_kind_check;
ALTER TABLE reminder_deliveries ADD CONSTRAINT reminder_deliveries_kind_check CHECK (kind IN ('new', 'quiz', 'live'));
DROP TABLE personal_reminders;
DROP TABLE notices;
ALTER TABLE accounts DROP COLUMN on_leaderboard;
DROP INDEX live_players_account_idx;
DROP INDEX quiz_attempts_account_idx;
ALTER TABLE quiz_attempts DROP COLUMN started_at;
ALTER TABLE quizzes DROP COLUMN show_leaderboard, DROP COLUMN show_score, DROP COLUMN shuffle_questions, DROP COLUMN pass_percent;
ALTER TABLE library_files ALTER COLUMN content SET STORAGE EXTENDED;
DELETE FROM library_documents WHERE kind <> 'pdf';
ALTER TABLE library_documents DROP CONSTRAINT library_documents_youtube_check, DROP CONSTRAINT library_documents_file_size_check;
ALTER TABLE library_documents DROP COLUMN video_id, DROP COLUMN content_type, DROP COLUMN kind;
ALTER TABLE library_documents ADD CONSTRAINT library_documents_file_size_check CHECK (file_size > 0);
