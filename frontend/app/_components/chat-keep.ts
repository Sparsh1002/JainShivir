import type { Teacher } from "./teacher";

// What this device keeps about the chat itself, for each account: whether the first message was shown, how long answers should be,
// which teacher was chosen with the switch, which one fits the last avatar, and when the chat was last deleted. The words of a chat
// are never kept here.
export type AnswerLength = "short" | "detailed";
type ChatKept = { greeted?: boolean; length?: AnswerLength; teacher?: Teacher; avatarTeacher?: Teacher; deletedAt?: number };

export const chatKeptKey = "shivir-chat";
let onlyHere: Record<string, ChatKept> = {};
const isTeacher = (value: unknown): value is Teacher => value === "sadhu" || value === "sadhvi";
const listeners = new Set<() => void>();

// Tells about a change on this page and in another tab.
export function subscribeToKept(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function parseKept(saved: string | null, accountId: string): ChatKept {
  try {
    const kept = (JSON.parse(saved ?? "{}") as Record<string, ChatKept | undefined> | null)?.[accountId];
    return {
      ...(kept?.greeted === true && { greeted: true }), ...((kept?.length === "short" || kept?.length === "detailed") && { length: kept.length }),
      ...(isTeacher(kept?.teacher) && { teacher: kept.teacher }), ...(isTeacher(kept?.avatarTeacher) && { avatarTeacher: kept.avatarTeacher }),
      ...(typeof kept?.deletedAt === "number" && { deletedAt: kept.deletedAt }),
    };
  } catch {
    return {};
  }
}

export function readKept(accountId: string): ChatKept {
  try {
    return parseKept(localStorage.getItem(chatKeptKey), accountId);
  } catch {
    return onlyHere[accountId] ?? {};
  }
}

export function changeKept(accountId: string, changes: ChatKept) {
  const next = { ...readKept(accountId), ...changes };
  onlyHere = { ...onlyHere, [accountId]: next };
  try {
    let all: Record<string, ChatKept> = {};
    try {
      all = JSON.parse(localStorage.getItem(chatKeptKey) ?? "{}") as Record<string, ChatKept> ?? {};
    } catch {
      // Something unreadable is written again.
    }
    localStorage.setItem(chatKeptKey, JSON.stringify({ ...all, [accountId]: next }));
  } catch {
    // The choice still works on this page when storage is disabled.
  }
  listeners.forEach((tell) => tell());
}

// A copy of the chat in another tab, or one restored by the browser, must not bring back what was deleted.
export const stillThere = <Item extends { at?: number }>(items: Item[], deletedAt = 0) => deletedAt ? items.filter(({ at = 0 }) => at > deletedAt) : items;
