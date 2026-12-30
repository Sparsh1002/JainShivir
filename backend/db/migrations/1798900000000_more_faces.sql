-- Up Migration

-- More faces to choose from.
ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|boy|elder|curly|uncle|woman|girl|granny|bun|young)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|color|none)-(plain|glasses))$');

-- Down Migration

ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^(curly|uncle)-', 'man-') WHERE avatar ~ '^(curly|uncle)-';
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^(bun|young)-', 'woman-') WHERE avatar ~ '^(bun|young)-';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|woman|boy|girl|elder|granny)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|color|none)-(plain|glasses))$');