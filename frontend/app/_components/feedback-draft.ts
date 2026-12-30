// backend/src/feedback/service.ts holds the same names and limits.
export const feedbackCategories = ["broken", "idea", "content", "sound", "account", "other"] as const;
export type FeedbackCategory = typeof feedbackCategories[number];
const shortest = 10;
export const longest = 1_000;

// "id" is set when the message is sent for the first time. The same message keeps it, so sending it again never makes a second one.
export type FeedbackDraft = { category: FeedbackCategory | null; message: string; id: string | null };
export const emptyDraft: FeedbackDraft = { category: null, message: "", id: null };

// The key names the account, so another person on this phone does not see it, and deleting the account takes it along.
const keyFor = (accountId: string) => `jinalya-feedback-${accountId}`;
// Used when this browser stores nothing.
const memory = new Map<string, FeedbackDraft>();

export function parseDraft(saved: string | null): FeedbackDraft {
  try {
    const { category, message, id } = JSON.parse(saved ?? "{}") as Partial<Record<keyof FeedbackDraft, unknown>>;
    return {
      category: feedbackCategories.find((name) => name === category) ?? null, message: typeof message === "string" ? message : "", id: typeof id === "string" ? id : null,
    };
  } catch {
    return emptyDraft;
  }
}

export function readDraft(accountId: string) {
  try {
    const saved = localStorage.getItem(keyFor(accountId));
    if (saved) return parseDraft(saved);
  } catch {
    // It may still be in memory.
  }
  return memory.get(accountId) ?? emptyDraft;
}

export function keepDraft(accountId: string, draft: FeedbackDraft) {
  const empty = !draft.message.trim() && !draft.category;
  if (empty) memory.delete(accountId);
  else memory.set(accountId, draft);
  try {
    if (empty) localStorage.removeItem(keyFor(accountId));
    else localStorage.setItem(keyFor(accountId), JSON.stringify(draft));
  } catch {
    // The text still survives closing the sheet.
  }
}

// Counted like the server does: tidy spaces, and one for each character that people see as one, such as an emoji.
export const messageLength = (message: string) => Array.from(message.normalize("NFC").replace(/[^\S\n]+/gu, " ").trim()).length;

export function draftIssue({ category, message }: FeedbackDraft): "category" | "short" | "long" | null {
  const length = messageLength(message);
  if (!category) return "category";
  return length < shortest ? "short" : length > longest ? "long" : null;
}
