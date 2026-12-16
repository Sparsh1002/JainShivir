"use client";

import { useSyncExternalStore } from "react";
import type { ThemeCopy } from "../_i18n/interface-messages";
import {
  getDefaultThemePreference, getThemePreference, setThemePreference, subscribeToTheme, themeOptions,
} from "./theme-preference";

export function ThemePicker({ copy }: { copy: ThemeCopy }) {
  const preference = useSyncExternalStore(subscribeToTheme, getThemePreference, getDefaultThemePreference);

  return (
    <fieldset className="theme-picker">
      <legend className="preference-label">{copy.appearance}</legend>
      <div className="theme-options">
        {themeOptions.map((option) => (
          <label key={option}>
            <input type="radio" name="theme-preference" value={option}
              checked={preference === option} onChange={() => setThemePreference(option)} />
            <span>{copy[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
