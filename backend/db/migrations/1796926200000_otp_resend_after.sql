-- Up Migration

ALTER TABLE auth_otp_challenges ADD COLUMN resend_after timestamptz;
UPDATE auth_otp_challenges SET resend_after = issued_at + interval '60 seconds';
ALTER TABLE auth_otp_challenges ALTER COLUMN resend_after SET NOT NULL;

-- Down Migration

ALTER TABLE auth_otp_challenges DROP COLUMN resend_after;
