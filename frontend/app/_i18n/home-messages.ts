import type { Locale } from "./messages";

const en = {
  label: "Home pages", today: "Today", practice: "My sadhana",
};

export const homeMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    label: "होम के पेज", today: "आज", practice: "मेरी साधना",
  },
  hinglish: {
    label: "Home ke pages", today: "Aaj", practice: "Meri sadhana",
  },
};
