// The rules for reading downloads, apart from the storage itself.

// Without internet, downloads stay readable this many days after the server last confirmed the login. Signing out ends it at once.
export const offlineDays = 7;
// How long a login lasts on the server. After this only the downloads open, until the person signs in again.
const loginHours = 24;
const hour = 60 * 60 * 1000;

// "since": signed in on this phone. "checkedAt": the server last confirmed it. "seenAt": the latest time this phone ever showed.
// "lockedAt": the server said the login had ended.
export type Owner = { id: string; name?: string; staff?: boolean; since?: number; checkedAt?: number; seenAt?: number; lockedAt?: number };

// The time of the server's answer, unless this phone's clock is behind it, so a clock that runs ahead adds no days.
// Without a readable Date header, as from an API on another address, the phone's own clock counts.
export const confirmedTime = (clock: number, date: string | null) => Math.min(clock, Date.parse(date ?? "") || clock);

export function mayRead(owner: Owner, clock: number) {
  const now = Math.max(clock, owner.seenAt ?? 0);
  const left = (owner.checkedAt ?? 0) + offlineDays * 24 * hour - now;
  return {
    now, books: left > 0,
    login: left > 0 && !owner.lockedAt && now - (owner.since ?? 0) < loginHours * hour,
    daysLeft: Math.max(0, Math.ceil(left / (24 * hour))),
  };
}

// A PDF names itself near its start.
export const readable = (data: Uint8Array) => new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-");

// Null where the browser has no way to make one, as on a plain http address. Then the size and the start are checked.
export async function fingerprint(data: ArrayBuffer | Uint8Array): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function damaged(data: ArrayBuffer, size: number | null, hash?: string | null) {
  if (data.byteLength !== size || !readable(new Uint8Array(data))) return true;
  const now = hash ? await fingerprint(data) : null;
  return now !== null && now !== hash;
}
