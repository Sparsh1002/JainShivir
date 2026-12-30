"use client";

import { useEffect } from "react";
import { sessionFetch } from "../api-url";
import { languageKey, type Locale } from "../_i18n/messages";
import { defaults, deviceStorageKey, parsePreferences, type DevicePreferences } from "./device-boot";
import { changePreferences, getPreferences } from "./device-preferences";
import { restoreList, restoreSadhana, sadhanaKeys, type SadhanaDays } from "./sadhana";
import { getThemePreference, setThemePreference, type ThemePreference } from "./theme-preference";

export type PracticeState = {
  sadhanaDays: SadhanaDays;
  sadhanaList: string[] | null;
  jaapDays: Record<string, number>;
  updatedAt: string;
};

type PreferencesState = {
  preferences: Partial<DevicePreferences>;
  language: Locale | null;
  theme: ThemePreference | null;
  updatedAt: string;
};

const practiceEvent = "shivir:practice";
const jaapKey = (accountId: string) => `shivir-jaap:${accountId}`;
const practiceAtKey = (accountId: string) => `shivir-practice-at:${accountId}`;
const prefsAtKey = "shivir-prefs-at";
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const waitMs = 800;

let practiceTimer: ReturnType<typeof setTimeout> | undefined;
let prefsTimer: ReturnType<typeof setTimeout> | undefined;
let syncingPractice = false;
let syncingPrefs = false;

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The page still works when storage is disabled.
  }
}

function stamp(ms: number) {
  return new Date(ms).toISOString();
}

function when(value: string | null) {
  const ms = value ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : 0;
}

export function restoreJaapDays(saved: string | null, accountId: string): Record<string, number> {
  try {
    const value: unknown = JSON.parse(saved ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const old = value as { accountId?: string; day?: string; count?: number };
    if (old.accountId === accountId && typeof old.day === "string" && dayPattern.test(old.day)
      && Number.isSafeInteger(old.count) && Number(old.count) > 0) {
      return { [old.day]: Number(old.count) };
    }
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([day, count]) => dayPattern.test(day) && Number.isSafeInteger(count) && Number(count) > 0 && Number(count) <= 100_000)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 400)
      .map(([day, count]) => [day, Number(count)]));
  } catch {
    return {};
  }
}

export function readPractice(accountId: string): PracticeState {
  const { days, list } = sadhanaKeys(accountId);
  const updatedAt = read(practiceAtKey(accountId)) ?? stamp(0);
  return {
    sadhanaDays: restoreSadhana(read(days)),
    sadhanaList: (() => {
      const saved = read(list);
      return saved === null ? null : restoreList(saved);
    })(),
    jaapDays: restoreJaapDays(read(jaapKey(accountId)), accountId),
    updatedAt: when(updatedAt) ? updatedAt : stamp(0),
  };
}

export function writePractice(accountId: string, state: PracticeState, touch = true) {
  const { days, list } = sadhanaKeys(accountId);
  write(days, JSON.stringify(state.sadhanaDays));
  if (state.sadhanaList) write(list, JSON.stringify(state.sadhanaList));
  write(jaapKey(accountId), JSON.stringify(state.jaapDays));
  const updatedAt = touch ? stamp(Date.now()) : state.updatedAt;
  write(practiceAtKey(accountId), updatedAt);
  window.dispatchEvent(new CustomEvent(practiceEvent, { detail: accountId }));
  return { ...state, updatedAt };
}

export function saveJaapCount(accountId: string, day: string, count: number) {
  const current = readPractice(accountId);
  const jaapDays = { ...current.jaapDays };
  if (count > 0) jaapDays[day] = count;
  else delete jaapDays[day];
  writePractice(accountId, { ...current, jaapDays });
  schedulePracticePush(accountId);
}

export function saveSadhanaLocal(accountId: string, sadhanaDays: SadhanaDays, sadhanaList?: string[] | null) {
  const current = readPractice(accountId);
  writePractice(accountId, {
    ...current,
    sadhanaDays,
    sadhanaList: sadhanaList === undefined ? current.sadhanaList : sadhanaList,
  });
  schedulePracticePush(accountId);
}

export function subscribePractice(accountId: string, onChange: () => void) {
  const onPractice = (event: Event) => {
    if (event instanceof CustomEvent && event.detail === accountId) onChange();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === sadhanaKeys(accountId).days || event.key === sadhanaKeys(accountId).list || event.key === jaapKey(accountId)) onChange();
  };
  window.addEventListener(practiceEvent, onPractice);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(practiceEvent, onPractice);
    window.removeEventListener("storage", onStorage);
  };
}

async function pushPractice(accountId: string) {
  if (syncingPractice) return;
  syncingPractice = true;
  try {
    const local = readPractice(accountId);
    const response = await sessionFetch("/practice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(local),
    });
    if (!response.ok) return;
    const remote = await response.json() as PracticeState;
    writePractice(accountId, {
      sadhanaDays: restoreSadhana(JSON.stringify(remote.sadhanaDays)),
      sadhanaList: remote.sadhanaList === null ? null : restoreList(JSON.stringify(remote.sadhanaList)),
      jaapDays: restoreJaapDays(JSON.stringify(remote.jaapDays), accountId),
      updatedAt: remote.updatedAt,
    }, false);
  } catch {
    // Kept on the phone; the next change or next visit tries again.
  } finally {
    syncingPractice = false;
  }
}

export function schedulePracticePush(accountId: string) {
  clearTimeout(practiceTimer);
  practiceTimer = setTimeout(() => void pushPractice(accountId), waitMs);
}

async function pullPractice(accountId: string) {
  try {
    const response = await sessionFetch("/practice");
    if (!response.ok) return;
    const remote = await response.json() as PracticeState;
    const local = readPractice(accountId);
    const remoteAt = when(remote.updatedAt);
    const localAt = when(local.updatedAt);
    const hasLocal = localAt > 0 || Object.keys(local.sadhanaDays).length > 0 || Object.keys(local.jaapDays).length > 0 || local.sadhanaList !== null;
    if (remoteAt > localAt) {
      writePractice(accountId, {
        sadhanaDays: restoreSadhana(JSON.stringify(remote.sadhanaDays)),
        sadhanaList: remote.sadhanaList === null ? null : restoreList(JSON.stringify(remote.sadhanaList)),
        jaapDays: restoreJaapDays(JSON.stringify(remote.jaapDays), accountId),
        updatedAt: remote.updatedAt,
      }, false);
    } else if (hasLocal && localAt >= remoteAt) {
      if (!localAt) writePractice(accountId, local);
      await pushPractice(accountId);
    }
  } catch {
    // Offline: keep the phone's copy.
  }
}

function readLocalPreferences(): PreferencesState {
  const updatedAt = read(prefsAtKey) ?? stamp(0);
  let language: Locale | null = null;
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved === "hi" || saved === "en" || saved === "hinglish") language = saved;
  } catch {
    // As above.
  }
  return {
    preferences: getPreferences(),
    language,
    theme: getThemePreference(),
    updatedAt: when(updatedAt) ? updatedAt : stamp(0),
  };
}

function applyPreferences(state: PreferencesState, touch = false) {
  if (state.preferences && Object.keys(state.preferences).length) {
    changePreferences({ ...defaults, ...parsePreferences(JSON.stringify(state.preferences)) }, { sync: false });
  }
  if (state.theme) setThemePreference(state.theme, { sync: false });
  if (state.language) {
    try {
      localStorage.setItem(languageKey, state.language);
    } catch {
      // As above.
    }
  }
  write(prefsAtKey, touch ? stamp(Date.now()) : state.updatedAt);
}

async function pushPreferences() {
  if (syncingPrefs) return;
  syncingPrefs = true;
  try {
    const local = readLocalPreferences();
    const response = await sessionFetch("/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferences: local.preferences,
        language: local.language,
        theme: local.theme,
        updatedAt: local.updatedAt,
      }),
    });
    if (!response.ok) return;
    const remote = await response.json() as PreferencesState;
    write(prefsAtKey, remote.updatedAt);
  } catch {
    // Kept on the phone.
  } finally {
    syncingPrefs = false;
  }
}

export function schedulePreferencesPush() {
  write(prefsAtKey, stamp(Date.now()));
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(() => void pushPreferences(), waitMs);
}

async function pullPreferences() {
  try {
    const response = await sessionFetch("/preferences");
    if (!response.ok) return;
    const remote = await response.json() as PreferencesState;
    const local = readLocalPreferences();
    const remoteAt = when(remote.updatedAt);
    const localAt = when(local.updatedAt);
    if (remoteAt > localAt) applyPreferences(remote);
    else if (localAt >= remoteAt && localAt > 0) await pushPreferences();
    else if (!remoteAt && Object.keys(local.preferences).length) {
      write(prefsAtKey, stamp(Date.now()));
      await pushPreferences();
    }
  } catch {
    // Offline.
  }
}

// Loads the account's practice and settings after sign-in, and saves pending changes when leaving.
export function useAccountSync(accountId: string) {
  useEffect(() => {
    void pullPractice(accountId);
    void pullPreferences();
    return () => {
      clearTimeout(practiceTimer);
      clearTimeout(prefsTimer);
      void pushPractice(accountId);
      void pushPreferences();
    };
  }, [accountId]);
}
