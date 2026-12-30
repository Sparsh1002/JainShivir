-- Up Migration

-- Quizzes are their own part of the app. New ones have no Shivir. Older ones keep theirs, because it decides who may see them.
ALTER TABLE quizzes ALTER COLUMN shivir_id DROP NOT NULL;
ALTER TABLE quizzes DROP CONSTRAINT quizzes_audience_check;
ALTER TABLE quizzes
    ADD CONSTRAINT quizzes_audience_check CHECK (audience IN ('code', 'everyone') OR (audience = 'shivir' AND shivir_id IS NOT NULL)),
    -- Six characters that cannot be mistaken for each other: no 0 or O, and no 1, I, or L.
    ADD COLUMN join_code text CHECK (join_code ~ '^[2-9A-HJKMNP-Z]{6}$'),
    ADD COLUMN elimination text NOT NULL DEFAULT 'off' CHECK (elimination IN ('off', 'wrong', 'lowest')),
    ADD COLUMN round_questions smallint NOT NULL DEFAULT 3 CHECK (round_questions BETWEEN 1 AND 10),
    ADD COLUMN out_percent smallint NOT NULL DEFAULT 20 CHECK (out_percent BETWEEN 5 AND 50),
    -- One clock for the whole quiz. Empty means that every question has its own.
    ADD COLUMN total_seconds integer CHECK (total_seconds BETWEEN 60 AND 10800),
    -- How long after the start someone may still begin. Empty means until the quiz closes.
    ADD COLUMN join_minutes smallint CHECK (join_minutes BETWEEN 1 AND 1440),
    ADD COLUMN wrong_points smallint NOT NULL DEFAULT 0 CHECK (wrong_points BETWEEN 0 AND 100),
    ADD COLUMN shuffle_options boolean NOT NULL DEFAULT true,
    ADD COLUMN leaderboard text NOT NULL DEFAULT 'all' CHECK (leaderboard IN ('all', 'top', 'off')),
    ADD COLUMN final_double boolean NOT NULL DEFAULT false,
    ADD COLUMN together boolean NOT NULL DEFAULT false,
    ADD COLUMN remind_minutes smallint DEFAULT 10 CHECK (remind_minutes BETWEEN 5 AND 1440);
UPDATE quizzes SET elimination = 'wrong' WHERE mode = 'live' AND knockout;
UPDATE quizzes SET leaderboard = 'off' WHERE NOT show_leaderboard;
ALTER TABLE quizzes
    ADD CONSTRAINT quizzes_elimination_mode_check CHECK (mode = 'live' OR elimination = 'off'),
    DROP COLUMN lives, DROP COLUMN lifeline, DROP COLUMN knockout, DROP COLUMN show_leaderboard;

-- Quizzes that are still ahead get their code now. The quiz's own id has to be part of the sum: without it, PostgreSQL works the code out once and gives it to all of them.
UPDATE quizzes q SET join_code = (
    SELECT string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + get_byte(decode(md5(r.id::text || q.id::text), 'hex'), n) % 31, 1), '')
    FROM (SELECT gen_random_uuid() AS id) r, generate_series(0, 5) AS n
) WHERE q.status = 'published' AND (q.mode = 'live' OR q.closes_at > now());
CREATE UNIQUE INDEX quizzes_join_code_idx ON quizzes (join_code) WHERE join_code IS NOT NULL;

ALTER TABLE live_sessions DROP CONSTRAINT live_sessions_code_check;
ALTER TABLE live_sessions
    -- Rooms that were opened before keep their six digits.
    ADD CONSTRAINT live_sessions_code_check CHECK (code ~ '^[0-9A-Z]{6}$'),
    -- When the quiz starts by itself. Empty means the host starts it.
    ADD COLUMN starts_at timestamptz,
    ADD COLUMN host_left_at timestamptz;

-- Nobody has lives. A player is in until "eliminated_position" is set.
ALTER TABLE live_players
    DROP COLUMN lives, DROP COLUMN lifeline_question_id,
    ADD COLUMN connected_at timestamptz,
    ADD COLUMN left_at timestamptz,
    -- The one question a lost connection did not put this person out at.
    ADD COLUMN kept_position smallint;

-- Down Migration

-- The older tables cannot hold a quiz without a Shivir.
DELETE FROM quizzes WHERE shivir_id IS NULL;
ALTER TABLE live_players
    DROP COLUMN kept_position, DROP COLUMN left_at, DROP COLUMN connected_at,
    ADD COLUMN lives smallint NOT NULL DEFAULT 1 CHECK (lives >= 0),
    ADD COLUMN lifeline_question_id uuid;
UPDATE live_players SET lives = 0 WHERE eliminated_position IS NOT NULL;
ALTER TABLE live_players ALTER COLUMN lives DROP DEFAULT;
ALTER TABLE live_sessions DROP CONSTRAINT live_sessions_code_check, DROP COLUMN host_left_at, DROP COLUMN starts_at;
UPDATE live_sessions SET status = 'cancelled', phase_ends_at = NULL WHERE status IN ('lobby', 'question', 'reveal') AND code !~ '^[0-9]{6}$';
UPDATE live_sessions SET code = lpad((abs(hashtext(id::text)::bigint) % 1000000)::text, 6, '0') WHERE code !~ '^[0-9]{6}$';
ALTER TABLE live_sessions ADD CONSTRAINT live_sessions_code_check CHECK (code ~ '^[0-9]{6}$');
DROP INDEX quizzes_join_code_idx;
ALTER TABLE quizzes
    ADD COLUMN lives smallint NOT NULL DEFAULT 1 CHECK (lives BETWEEN 1 AND 3),
    ADD COLUMN lifeline boolean NOT NULL DEFAULT true,
    ADD COLUMN knockout boolean NOT NULL DEFAULT true,
    ADD COLUMN show_leaderboard boolean NOT NULL DEFAULT true;
UPDATE quizzes SET knockout = false WHERE mode = 'live' AND elimination = 'off';
UPDATE quizzes SET show_leaderboard = false WHERE leaderboard = 'off';
UPDATE quizzes SET audience = 'shivir' WHERE audience = 'code';
ALTER TABLE quizzes
    DROP CONSTRAINT quizzes_elimination_mode_check, DROP CONSTRAINT quizzes_audience_check,
    DROP COLUMN remind_minutes, DROP COLUMN together, DROP COLUMN final_double, DROP COLUMN leaderboard, DROP COLUMN shuffle_options, DROP COLUMN wrong_points,
    DROP COLUMN join_minutes, DROP COLUMN total_seconds, DROP COLUMN out_percent, DROP COLUMN round_questions, DROP COLUMN elimination, DROP COLUMN join_code;
ALTER TABLE quizzes
    ADD CONSTRAINT quizzes_audience_check CHECK (audience IN ('shivir', 'everyone')),
    ALTER COLUMN shivir_id SET NOT NULL;
