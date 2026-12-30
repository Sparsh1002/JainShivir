import { useSyncExternalStore } from "react";
import { defaults, deviceStorageKey as storageKey, parsePreferences, type DevicePreferences } from "./device-boot";

const changeEvent = "shivir:device";
let cached: { saved: string | null; value: DevicePreferences } = { saved: null, value: defaults };

export function getPreferences() {
  let saved: string | null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    return cached.value;
  }
  if (saved !== cached.saved) cached = { saved, value: parsePreferences(saved) };
  return cached.value;
}

function apply({ textSize, contrast, calm }: DevicePreferences) {
  const { dataset } = document.documentElement;
  if (textSize === "normal") delete dataset.textSize;
  else dataset.textSize = textSize;
  if (contrast === "clear") dataset.contrast = "clear";
  else delete dataset.contrast;
  if (calm) dataset.motion = "calm";
  else delete dataset.motion;
}

export function changePreferences(changes: Partial<DevicePreferences>, options?: { sync?: boolean }) {
  const value = { ...getPreferences(), ...changes };
  const saved = JSON.stringify(value);
  try {
    localStorage.setItem(storageKey, saved);
    cached = { saved, value };
  } catch {
    // The choice still applies on this page when storage is disabled.
    cached = { ...cached, value };
  }
  apply(value);
  window.dispatchEvent(new Event(changeEvent));
  if (options?.sync !== false) {
    void import("./track").then(({ track }) => track("settings_changed")).catch(() => undefined);
    void import("./account-sync").then(({ schedulePreferencesPush }) => schedulePreferencesPush()).catch(() => undefined);
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== storageKey && event.key !== null) return;
    apply(getPreferences());
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useDevicePreferences() {
  return useSyncExternalStore(subscribe, getPreferences, () => defaults);
}

const lessMotion = "(prefers-reduced-motion: reduce)";
function onMotion(onChange: () => void) {
  const query = window.matchMedia(lessMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// True when the phone or the person's own setting asks for less motion. It asks the browser itself, so the sign-in page needs no animation library.
export function useCalm() {
  const system = useSyncExternalStore(onMotion, () => window.matchMedia(lessMotion).matches, () => false);
  const { calm } = useDevicePreferences();
  return system || calm;
}
