import { useSyncExternalStore } from "react";

const changed = "shivir:seen";
export const seenKey = (accountId: string) => `shivir-notices:${accountId}`;
// Used when the browser does not allow storage. The count then comes back after a refresh.
const kept = new Map<string, string>();

function read(key: string) {
  try {
    return kept.get(key) ?? localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(changed, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(changed, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function markSeen(key: string, seen: string) {
  if (read(key) === seen) return;
  try {
    localStorage.setItem(key, seen);
    kept.delete(key);
  } catch {
    kept.set(key, seen);
  }
  window.dispatchEvent(new Event(changed));
}

function parse(seen: string): unknown[] {
  try {
    const value: unknown = JSON.parse(seen);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

// What this account has already seen in the bell, remembered on this device.
export function useSeen(key: string) {
  return parse(useSyncExternalStore(subscribe, () => read(key), () => "[]"));
}
