-- Up Migration

-- More looks for all ages. The muhpatti gets a swastik and a small print, and the saffron one goes back to white.
ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = replace(avatar, '-color-', '-white-') WHERE avatar LIKE '%-color-%';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|teen|beard|boy|tot|curly|uncle|elder|woman|braid|bun|girl|bob|young|aunt|granny)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|swastik|print|none)-(plain|glasses))$');

-- Down Migration

ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = regexp_replace(avatar, '-(swastik|print)-', '-white-') WHERE avatar ~ '-(swastik|print)-';
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^(teen|beard)-', 'man-') WHERE avatar ~ '^(teen|beard)-';
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^tot-', 'boy-') WHERE avatar ~ '^tot-';
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^(braid|aunt)-', 'woman-') WHERE avatar ~ '^(braid|aunt)-';
UPDATE account_profiles SET avatar = regexp_replace(avatar, '^bob-', 'girl-') WHERE avatar ~ '^bob-';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|boy|elder|curly|uncle|woman|girl|granny|bun|young)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|color|none)-(plain|glasses))$');
