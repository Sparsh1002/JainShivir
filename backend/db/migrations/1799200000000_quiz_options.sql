-- Up Migration

-- Every default is how quizzes worked before, so quizzes that already exist do not change.
ALTER TABLE quizzes
    ADD COLUMN reveal_answers text NOT NULL DEFAULT 'closed' CHECK (reveal_answers IN ('closed', 'finished', 'each')),
    ADD COLUMN points_mode text NOT NULL DEFAULT 'speed' CHECK (points_mode IN ('speed', 'equal')),
    ADD COLUMN max_attempts smallint NOT NULL DEFAULT 1 CHECK (max_attempts BETWEEN 1 AND 3),
    ADD COLUMN knockout boolean NOT NULL DEFAULT true,
    ADD COLUMN auto_next_seconds smallint CHECK (auto_next_seconds BETWEEN 5 AND 60),
    ADD COLUMN late_join boolean NOT NULL DEFAULT false,
    -- Trying again after seeing the answers would prove nothing.
    ADD CONSTRAINT quizzes_attempts_check CHECK (max_attempts = 1 OR reveal_answers <> 'each');

-- Empty means the time set for the whole quiz.
ALTER TABLE quiz_questions ADD COLUMN seconds smallint CHECK (seconds BETWEEN 5 AND 120);

-- A person can have several attempts. Exactly one of them, the best, counts in results and on the leaderboard.
ALTER TABLE quiz_answers DROP CONSTRAINT quiz_answers_quiz_id_account_id_fkey, DROP CONSTRAINT quiz_answers_pkey;
ALTER TABLE quiz_attempts DROP CONSTRAINT quiz_attempts_pkey;
ALTER TABLE quiz_attempts
    ADD COLUMN number smallint NOT NULL DEFAULT 1 CHECK (number >= 1),
    ADD COLUMN counted boolean NOT NULL DEFAULT true,
    ADD PRIMARY KEY (quiz_id, account_id, number);
CREATE UNIQUE INDEX quiz_attempts_counted_idx ON quiz_attempts (quiz_id, account_id) WHERE counted;
ALTER TABLE quiz_answers
    ADD COLUMN number smallint NOT NULL DEFAULT 1,
    ADD PRIMARY KEY (quiz_id, account_id, number, question_id),
    ADD FOREIGN KEY (quiz_id, account_id, number) REFERENCES quiz_attempts (quiz_id, account_id, number) ON DELETE CASCADE;

-- The host asked a live quiz that moves on by itself to wait after this question.
ALTER TABLE live_sessions ADD COLUMN held boolean NOT NULL DEFAULT false;

-- Down Migration

ALTER TABLE live_sessions DROP COLUMN held;
DELETE FROM quiz_attempts WHERE NOT counted;
ALTER TABLE quiz_answers DROP CONSTRAINT quiz_answers_quiz_id_account_id_number_fkey, DROP CONSTRAINT quiz_answers_pkey, DROP COLUMN number;
DROP INDEX quiz_attempts_counted_idx;
ALTER TABLE quiz_attempts DROP CONSTRAINT quiz_attempts_pkey, DROP COLUMN counted, DROP COLUMN number, ADD PRIMARY KEY (quiz_id, account_id);
ALTER TABLE quiz_answers
    ADD PRIMARY KEY (quiz_id, account_id, question_id),
    ADD FOREIGN KEY (quiz_id, account_id) REFERENCES quiz_attempts (quiz_id, account_id) ON DELETE CASCADE;
ALTER TABLE quiz_questions DROP COLUMN seconds;
ALTER TABLE quizzes DROP CONSTRAINT quizzes_attempts_check, DROP COLUMN late_join, DROP COLUMN auto_next_seconds, DROP COLUMN knockout,
    DROP COLUMN max_attempts, DROP COLUMN points_mode, DROP COLUMN reveal_answers;
