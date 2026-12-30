"use client";

import { useSyncExternalStore } from "react";
import type { ThemeCopy } from "../_i18n/interface-messages";
import { getPreferences } from "./device-preferences";
import {
  getDefaultThemePreference, getThemePreference, setThemePreference, subscribeToTheme, themeOptions,
} from "./theme-preference";

export function reveal(from: Element | null, change: () => void) {
  if (!from || !("startViewTransition" in document) || getPreferences().calm || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const box = from.getBoundingClientRect();
  const center = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
  document.startViewTransition(change).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${center})`, `circle(${Math.hypot(window.innerWidth, window.innerHeight)}px at ${center})`] },
      { duration: 650, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
    );
  }, () => undefined);
}

export function ThemePicker({ copy, name }: { copy: ThemeCopy; name: string }) {
  const preference = useSyncExternalStore(subscribeToTheme, getThemePreference, getDefaultThemePreference);

  return (
    <fieldset className="theme-picker">
      <legend className="preference-label">{copy.appearance}</legend>
      <div className="theme-options">
        {themeOptions.map((option) => (
          <label key={option}>
            <input type="radio" name={name} value={option}
              checked={preference === option} onChange={(event) => reveal(event.currentTarget.parentElement, () => setThemePreference(option))} />
            <span>{copy[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
