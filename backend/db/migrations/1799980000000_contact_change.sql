-- Up Migration

-- Signed-in people may verify a new email or WhatsApp number with the same OTP link path.
DO $$
DECLARE constraint_name text;
BEGIN
  SELECT con.conname INTO constraint_name
  FROM pg_constraint con
  WHERE con.conrelid = 'auth_otp_challenges'::regclass
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) LIKE '%link_account_id%'
    AND pg_get_constraintdef(con.oid) LIKE '%phone%';
  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE auth_otp_challenges DROP CONSTRAINT %I', constraint_name);
  END IF;
END $$;

ALTER TABLE auth_otp_challenges
  ADD CONSTRAINT auth_otp_link_channel_check
  CHECK (link_account_id IS NULL OR channel IN ('email', 'phone'));

-- Down Migration

ALTER TABLE auth_otp_challenges DROP CONSTRAINT IF EXISTS auth_otp_link_channel_check;
ALTER TABLE auth_otp_challenges
  ADD CHECK (link_account_id IS NULL OR channel = 'phone');
