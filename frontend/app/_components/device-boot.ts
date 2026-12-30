export const textSizes = ["normal", "large", "larger"] as const;
// There was a fourth size for a short time. Whoever chose it keeps the biggest one there is.
const oldSize = "largest";
export const musicChoices = ["off", "tune", "navkar"] as const;
export type MusicChoice = typeof musicChoices[number];
export const speeds = ["slow", "normal", "fast"] as const;
/** Only the two on-device reading voices — no system / device voices in Settings. */
export const readingVoices = ["woman", "man"] as const;
export type ReadingVoice = (typeof readingVoices)[number];
const menus = ["full", "small"] as const;
export const backgrounds = ["page", "petals", "leaves", "stars", "off"] as const;
const contrasts = ["normal", "clear"] as const;
export const firstPages = ["home", "quizzes", "library", "guide"] as const;
export const homeCards = ["shelf", "gatha", "sadhana", "sun", "jaap", "samayik", "vows"] as const;
export type HomeCard = typeof homeCards[number];
export type DevicePreferences = {
  textSize: (typeof textSizes)[number]; calm: boolean; music: MusicChoice; voice: ReadingVoice; speed: (typeof speeds)[number];
  contrast: (typeof contrasts)[number]; firstPage: (typeof firstPages)[number]; menu: (typeof menus)[number]; background: (typeof backgrounds)[number]; sound: boolean; vibration: boolean; awake: boolean; tanpura: boolean; hidden: HomeCard[];
};

export const deviceStorageKey = "shivir-device";
// Set while someone is signed in on this device, so the next start can show the app's outline instead of the sign-in page.
export const returningKey = "shivir-returning";
export const defaults: DevicePreferences = { textSize: "normal", contrast: "normal", firstPage: "home", calm: false, music: "tune", voice: "woman", speed: "normal", menu: "full", background: "page", sound: true, vibration: true, awake: true, tanpura: true, hidden: [] };

export function parsePreferences(saved: string | null): DevicePreferences {
  try {
    const input = JSON.parse(saved ?? "{}") as Partial<DevicePreferences> | null;
    const flag = (key: "calm" | "sound" | "vibration" | "awake" | "tanpura") => typeof input?.[key] === "boolean" ? input[key] : defaults[key];
    return {
      textSize: (input?.textSize as unknown) === oldSize ? "larger" : textSizes.find((size) => size === input?.textSize) ?? defaults.textSize,
      contrast: contrasts.find((contrast) => contrast === input?.contrast) ?? defaults.contrast,
      firstPage: firstPages.find((page) => page === input?.firstPage) ?? defaults.firstPage,
      // Music was once only on or off.
      music: (input?.music as unknown) === false ? "off" : musicChoices.find((choice) => choice === input?.music) ?? defaults.music,
      voice: readingVoices.find((choice) => choice === input?.voice) ?? defaults.voice,
      speed: speeds.find((speed) => speed === input?.speed) ?? defaults.speed,
      menu: menus.find((menu) => menu === input?.menu) ?? defaults.menu,
      background: backgrounds.find((background) => background === input?.background) ?? defaults.background,
      hidden: Array.isArray(input?.hidden) ? homeCards.filter((card) => input.hidden?.includes(card)) : defaults.hidden,
      calm: flag("calm"), sound: flag("sound"), vibration: flag("vibration"), awake: flag("awake"), tanpura: flag("tanpura"),
    };
  } catch {
    return defaults;
  }
}

// Runs in the document head, so the language, text size, and calm motion are right from the first paint.
export const deviceBootScript = `(() => {
  try {
    const language = localStorage.getItem("shivir-language");
    if (location.pathname === "/" && (language === "en" || language === "hinglish")) location.replace("/" + language + "/" + location.search + location.hash);
    const saved = JSON.parse(localStorage.getItem(${JSON.stringify(deviceStorageKey)}) || "{}");
    const root = document.documentElement;
    if (saved.textSize === ${JSON.stringify(oldSize)}) saved.textSize = "larger";
    if (${JSON.stringify(textSizes.slice(1))}.includes(saved.textSize)) root.dataset.textSize = saved.textSize;
    if (saved.contrast === "clear") root.dataset.contrast = "clear";
    if (saved.calm === true) root.dataset.motion = "calm";
    // The greeting turns to dusk at the same hours as dayPart in hero-scene.tsx.
    const hour = new Date().getHours();
    if (hour < 5 || hour >= 19) root.dataset.evening = "";
    if (localStorage.getItem(${JSON.stringify(returningKey)})) root.dataset.returning = saved.menu === "small" ? "small" : "full";
  } catch {}
})();`;
