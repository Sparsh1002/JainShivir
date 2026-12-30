import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  getThemePreference, setThemePreference, subscribeToTheme, themeStorageKey,
} from "../app/_components/theme-preference.ts";

test("the theme picker persists choices and responds to device and tab changes", (t) => {
  const media = Object.assign(new EventTarget(), { matches: false });
  const browser = Object.assign(new EventTarget(), { matchMedia: () => media });
  const dataset = { themePreference: "system", theme: "light" };
  const storage = new Map();
  for (const [name, value] of Object.entries({
    window: browser,
    document: { documentElement: { dataset } },
    localStorage: { setItem: (key, value) => storage.set(key, value) },
  })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }

  const changes = [];
  const unsubscribe = subscribeToTheme(() => changes.push(getThemePreference()));
  setThemePreference("dark");
  assert.equal(dataset.theme, "dark");
  assert.equal(storage.get(themeStorageKey), "dark");
  setThemePreference("system");
  assert.equal(dataset.theme, "light");
  media.matches = true;
  media.dispatchEvent(new Event("change"));
  assert.equal(dataset.theme, "dark");

  browser.dispatchEvent(Object.assign(new Event("storage"), { key: themeStorageKey, newValue: "light" }));
  assert.equal(dataset.theme, "light");
  media.dispatchEvent(new Event("change"));
  assert.equal(dataset.theme, "light");
  assert.deepEqual(changes, ["dark", "system", "light"]);
  unsubscribe();
});

function luminance(hex) {
  const channels = hex.match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16) / 255).map(
    (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function palette(css) {
  return Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(
    ([, key, value]) => [key, luminance(value)],
  ));
}

test("text, buttons, form borders, and focus indicators contrast in both themes", async () => {
  const css = await readFile(new URL("../app/_styles/tokens.css", import.meta.url), "utf8");
  const light = palette(css.match(/:root\s*\{([^}]+)\}/)[1]);
  const dark = { ...light, ...palette(css.match(/:root\[data-theme="dark"\]\s*\{([^}]+)\}/)[1]) };

  const themes = { light, dark };
  for (const [, tone, rule] of css.matchAll(/^\[data-tone="(\w+)"\]\s*\{([^}]+)\}/gm)) {
    const night = css.match(new RegExp(`:root\\[data-theme="dark"\\] \\[data-tone="${tone}"\\]\\s*\\{([^}]+)\\}`))?.[1];
    assert.ok(night, `${tone} has no dark colours`);
    themes[`light ${tone}`] = { ...light, ...palette(rule) };
    themes[`dark ${tone}`] = { ...dark, ...palette(rule), ...palette(night) };
  }
  assert.equal(Object.keys(themes).length, 16);
  for (const [name, tokens] of Object.entries(themes)) {
    for (const [foreground, background, minimum] of [
      ["text", "background", 4.5], ["text", "surface", 4.5], ["text", "surface-subtle", 4.5],
      ["muted", "surface", 4.5], ["muted", "surface-subtle", 4.5], ["muted", "background", 4.5],
      ["accent", "surface", 4.5], ["accent", "accent-soft", 4.5],
      ...["hero-text", "hero-muted", "hero-accent"].flatMap((token) =>
        ["hero"].map((background) => [token, background, 4.5])),
      ["on-accent", "fill-from", 4.5], ["on-accent", "fill-to", 4.5],
      ["notice-text", "notice-bg", 4.5], ["success-text", "success-bg", 4.5],
      ["control-line", "surface", 3], ["focus", "surface", 3], ["focus", "background", 3],
    ]) {
      const values = [tokens[foreground], tokens[background]].sort((a, b) => b - a);
      const ratio = (values[0] + 0.05) / (values[1] + 0.05);
      assert.ok(ratio >= minimum, `${name}: ${foreground}/${background} is ${ratio.toFixed(2)}:1`);
    }
  }
});
