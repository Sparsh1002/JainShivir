export const themeStorageKey = "shivir-theme";
export const themeOptions = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof themeOptions)[number];

const systemQuery = "(prefers-color-scheme: dark)";
const changeEvent = "shivir:theme";

function asPreference(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

// Runs in the document head so a saved theme is applied before the first paint.
export const themeBootScript = `(() => {
  let saved;
  try { saved = localStorage.getItem(${JSON.stringify(themeStorageKey)}); } catch {}
  const preference = saved === "light" || saved === "dark" ? saved : "system";
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = preference === "system"
    ? (window.matchMedia("${systemQuery}").matches ? "dark" : "light")
    : preference;
})();`;

export function getThemePreference() {
  return asPreference(document.documentElement.dataset.themePreference);
}

export function getDefaultThemePreference(): ThemePreference {
  return "system";
}

function applyTheme(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = preference === "system"
    ? (window.matchMedia(systemQuery).matches ? "dark" : "light")
    : preference;
}

export function setThemePreference(preference: ThemePreference, options?: { sync?: boolean }) {
  applyTheme(preference);
  try {
    localStorage.setItem(themeStorageKey, preference);
  } catch {
    // The chosen theme can still apply on this page when storage is disabled.
  }
  window.dispatchEvent(new Event(changeEvent));
  if (options?.sync !== false) {
    void import("./account-sync").then(({ schedulePreferencesPush }) => schedulePreferencesPush()).catch(() => undefined);
  }
}

export function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(systemQuery);
  const onSystemChange = () => {
    if (getThemePreference() === "system") applyTheme("system");
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === themeStorageKey || event.key === null) {
      applyTheme(asPreference(event.newValue));
      onChange();
    }
  };
  media.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}
