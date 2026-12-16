-- Up Migration

ALTER TABLE auth_otp_challenges
    ADD COLUMN profile_after_otp boolean NOT NULL DEFAULT false,
    ADD COLUMN profile_token_hash bytea UNIQUE CHECK (octet_length(profile_token_hash) = 32),
    ADD COLUMN profile_expires_at timestamptz,
    DROP CONSTRAINT auth_otp_signup_fields_check;

ALTER TABLE auth_otp_challenges ADD CONSTRAINT auth_otp_signup_fields_check CHECK (
    (profile_after_otp AND registration_name IS NULL AND signup_notice_version IS NULL AND link_account_id IS NULL)
    OR (NOT profile_after_otp AND (
        (registration_name IS NULL AND invitation_hash IS NULL AND signup_notice_version IS NULL)
        OR (registration_name IS NOT NULL AND (invitation_hash IS NOT NULL OR signup_notice_version IS NOT NULL))
    ))
);

CREATE TABLE account_profiles (
    account_id uuid PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    age_at_signup smallint NOT NULL CHECK (age_at_signup BETWEEN 18 AND 125),
    state_code text NOT NULL CHECK (state_code ~ '^[A-Z]{2}$'),
    city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 1 AND 100),
    contact_phone text CHECK (contact_phone ~ '^[+][1-9][0-9]{7,14}$'),
    contact_email text,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (contact_phone IS NULL OR contact_email IS NULL)
);

-- Down Migration

DROP TABLE account_profiles;
DELETE FROM auth_otp_challenges WHERE profile_after_otp;
ALTER TABLE auth_otp_challenges DROP CONSTRAINT auth_otp_signup_fields_check,
    DROP COLUMN profile_after_otp, DROP COLUMN profile_token_hash, DROP COLUMN profile_expires_at;
ALTER TABLE auth_otp_challenges ADD CONSTRAINT auth_otp_signup_fields_check CHECK (
    (registration_name IS NULL AND invitation_hash IS NULL AND signup_notice_version IS NULL)
    OR (registration_name IS NOT NULL AND (invitation_hash IS NOT NULL OR signup_notice_version IS NOT NULL))
);
