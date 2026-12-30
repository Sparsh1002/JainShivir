const tones = "(home|shivir|quizzes|library|family|staff)";
const people = "(man|teen|beard|boy|tot|curly|uncle|elder|woman|braid|bun|girl|bob|young|aunt|granny)";

// The same text is a check constraint on account_profiles.avatar.
export const avatarPattern = `^(letter-${tones}|${people}-${tones}-[1-4]-(white|edge|swastik|none)-(plain|glasses))$`;
const avatar = new RegExp(avatarPattern);

export const isAvatar = (value: unknown): value is string => typeof value === "string" && avatar.test(value);