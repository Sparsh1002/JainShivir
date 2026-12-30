-- Up Migration

-- Avatars are drawn people now. The lotus is no longer offered, so those accounts go back to their first letter.
ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = replace(avatar, 'swan-', 'letter-') WHERE avatar LIKE 'swan-%';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|woman|boy|girl|elder|granny)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|color|none)-(plain|glasses))$');

-- Down Migration

ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = 'letter-' || split_part(avatar, '-', 2) WHERE avatar NOT LIKE 'letter-%';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter|swan)-(home|shivir|quizzes|library|family|staff)$');