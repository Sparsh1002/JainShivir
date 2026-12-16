-- Up Migration

CREATE TABLE auth_phone_identities (
    phone text PRIMARY KEY CHECK (phone ~ '^[+][1-9][0-9]{7,14}$'),
    account_id uuid NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
    verified_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE auth_otp_challenges RENAME COLUMN email TO destination;
ALTER TABLE auth_otp_challenges
    ADD COLUMN channel text NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'phone')),
    ADD COLUMN link_account_id uuid REFERENCES accounts (id) ON DELETE CASCADE,
    ADD CHECK (link_account_id IS NULL OR channel = 'phone');
CREATE INDEX auth_otp_challenges_link_account_idx ON auth_otp_challenges (link_account_id);

ALTER TABLE auth_sessions ADD COLUMN email_verified_at timestamptz;

-- Down Migration

ALTER TABLE auth_sessions DROP COLUMN email_verified_at;
DELETE FROM auth_otp_challenges WHERE channel = 'phone';
ALTER TABLE auth_otp_challenges DROP COLUMN link_account_id, DROP COLUMN channel;
ALTER TABLE auth_otp_challenges RENAME COLUMN destination TO email;
DROP TABLE auth_phone_identities;
