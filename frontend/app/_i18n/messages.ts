export const languages = {
  hi: { href: "/", tag: "hi", label: "हिंदी" },
  en: { href: "/en/", tag: "en", label: "English" },
  hinglish: { href: "/hinglish/", tag: "hi-Latn", label: "Hinglish" },
} as const;

export type Locale = keyof typeof languages;
// Hindi is the main language and lives at "/". The first Hindi address, "/hi/", still opens the same page.
export const languageOrder = ["hi", "hinglish", "en"] as const satisfies readonly Locale[];
export const languageKey = "shivir-language";

type Messages = {
  name: string;
  greeting: string;
  description: string;
  languageNavigation: string;
  skipToContent: string;
};

export const messages: Record<Locale, Messages> = {
  en: {
    name: "Jinalya",
    greeting: "Jai Jinendra",
    description: "A simple space for children, families, and Shivir organizers.",
    languageNavigation: "Language",
    skipToContent: "Skip to main content",
  },
  hi: {
    name: "जिनालय",
    greeting: "जय जिनेन्द्र",
    description: "स्वाध्याय, सामायिक, प्रश्नोत्तरी और शिविर, सब एक ऐप में।",
    languageNavigation: "भाषा",
    skipToContent: "मुख्य सामग्री पर जाएँ",
  },
  hinglish: {
    name: "Jinalya",
    greeting: "Jai Jinendra",
    description: "Bachchon, parents aur Shivir organizers ke liye ek aasaan app.",
    languageNavigation: "Bhasha",
    skipToContent: "Seedha mukhya section par jaayein",
  },
};
