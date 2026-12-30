import type { Locale } from "../_i18n/messages";
import type { Topic } from "./practice";

export const companionKey = "shivir-companion";
// What the server remembers between visits. Null in the overview means it cannot be read now.
export type Memory = { enabled: boolean; topics: string[]; lastTopic: string | null; depth: "simple" | "normal" | "deeper"; callName: string };
export type CompanionOverview = {
  ai: boolean; speech: boolean; listen?: boolean; limit: number | null; resetHours: number | null; remaining: number | null; resetsAt: string | null;
  streak: number; days: number; week: boolean[]; today: { answered: number; correct: number }; topics: (Topic & { text: string; titles?: Record<Locale, string> })[];
  // An older server does not send it.
  memory?: Memory | null;
};
export type CompanionRequest = { id: number; ask: string };
// An answer that is on its way, or one that came after the person left the chat.
export type CompanionWork = "thinking" | "ready" | null;

// After a login ended, the same person gets the chat back. Anyone else who signs in deletes it.
export function keepCompanionOf(accountId: string) {
  try {
    const saved = window.sessionStorage.getItem(companionKey);
    if (saved && (JSON.parse(saved) as { accountId?: string } | null)?.accountId !== accountId) forgetCompanion();
  } catch {
    forgetCompanion();
  }
}

export function forgetCompanion() {
  try {
    window.sessionStorage.removeItem(companionKey);
  } catch {
    // Nothing was stored.
  }
}
