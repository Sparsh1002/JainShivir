-- Up Migration

-- The muhpatti with a small print is gone. People who wore it get the white one.
ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
UPDATE account_profiles SET avatar = replace(avatar, '-print-', '-white-') WHERE avatar LIKE '%-print-%';
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|teen|beard|boy|tot|curly|uncle|elder|woman|braid|bun|girl|bob|young|aunt|granny)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|swastik|none)-(plain|glasses))$');

-- Down Migration

ALTER TABLE account_profiles DROP CONSTRAINT account_profiles_avatar_check;
ALTER TABLE account_profiles ADD CONSTRAINT account_profiles_avatar_check
    CHECK (avatar ~ '^(letter-(home|shivir|quizzes|library|family|staff)|(man|teen|beard|boy|tot|curly|uncle|elder|woman|braid|bun|girl|bob|young|aunt|granny)-(home|shivir|quizzes|library|family|staff)-[1-4]-(white|edge|swastik|print|none)-(plain|glasses))$');
