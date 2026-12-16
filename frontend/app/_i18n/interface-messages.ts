import type { Locale } from "./messages";

const en = {
  settings: "Settings",
  childrenTool: "Children",
  theme: { appearance: "Appearance", system: "System", light: "Light", dark: "Dark" },
  home: {
    headline: "A simpler Shivir day",
    intro: "Registration, attendance, and daily Tap in one place.",
    workspace: "Your Shivir workspace",
    support: "Connection tools",
    footer: "For Shivir families and organizers",
  },
};

export type ThemeCopy = typeof en.theme;

export const interfaceMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    settings: "सेटिंग्स",
    childrenTool: "बच्चे",
    theme: { appearance: "दिखावट", system: "डिवाइस के अनुसार", light: "हल्का", dark: "गहरा" },
    home: {
      headline: "शिविर का हर दिन आसान",
      intro: "पंजीकरण, उपस्थिति और दैनिक तप, सब एक ही जगह।",
      workspace: "आपका शिविर",
      support: "कनेक्शन के विकल्प",
      footer: "शिविर के परिवारों और आयोजकों के लिए",
    },
  },
  hinglish: {
    settings: "Settings",
    childrenTool: "Bachche",
    theme: { appearance: "Theme", system: "System", light: "Light", dark: "Dark" },
    home: {
      headline: "Shivir ka har din aasaan",
      intro: "Registration, attendance aur daily Tap, sab ek jagah.",
      workspace: "Aapka Shivir workspace",
      support: "Connection tools",
      footer: "Shivir families aur organizers ke liye",
    },
  },
};
