-- Up Migration

-- Accounts made before the sign-up form have no profile row, so everything here has to be optional.
ALTER TABLE account_profiles
    ALTER COLUMN age_at_signup DROP NOT NULL,
    ALTER COLUMN state_code DROP NOT NULL,
    ALTER COLUMN city DROP NOT NULL,
    ADD COLUMN about text NOT NULL DEFAULT '' CHECK (char_length(about) <= 160),
    ADD COLUMN avatar text CHECK (avatar ~ '^(letter|swan)-(home|shivir|quizzes|library|family|staff)$'),
    ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
    ADD CONSTRAINT account_profiles_place_check CHECK ((state_code IS NULL) = (city IS NULL));

CREATE TABLE account_photos (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    version uuid NOT NULL DEFAULT gen_random_uuid(),
    content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 524288),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration

DROP TABLE account_photos;
DELETE FROM account_profiles WHERE age_at_signup IS NULL OR state_code IS NULL OR city IS NULL;
ALTER TABLE account_profiles
    DROP CONSTRAINT account_profiles_place_check,
    DROP COLUMN about, DROP COLUMN avatar, DROP COLUMN updated_at,
    ALTER COLUMN age_at_signup SET NOT NULL,
    ALTER COLUMN state_code SET NOT NULL,
    ALTER COLUMN city SET NOT NULL;
