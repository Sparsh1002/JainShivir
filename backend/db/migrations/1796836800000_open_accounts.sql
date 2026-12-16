-- Up Migration

ALTER TABLE auth_email_identities ADD COLUMN verified_at timestamptz;

ALTER TABLE auth_otp_challenges
    DROP CONSTRAINT auth_otp_challenges_check,
    ADD COLUMN signup_notice_version text,
    ADD CONSTRAINT auth_otp_signup_fields_check CHECK (
        (registration_name IS NULL AND invitation_hash IS NULL AND signup_notice_version IS NULL)
        OR (registration_name IS NOT NULL AND (invitation_hash IS NOT NULL OR signup_notice_version IS NOT NULL))
    );

CREATE TABLE account_signup_acknowledgements (
    account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
    notice_version text NOT NULL,
    acknowledged_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, notice_version)
);

-- Down Migration

DROP TABLE account_signup_acknowledgements;
DELETE FROM auth_otp_challenges WHERE registration_name IS NOT NULL AND invitation_hash IS NULL;
ALTER TABLE auth_otp_challenges
    DROP CONSTRAINT auth_otp_signup_fields_check,
    DROP COLUMN signup_notice_version,
    ADD CHECK ((invitation_hash IS NULL) = (registration_name IS NULL));
ALTER TABLE auth_email_identities DROP COLUMN verified_at;
