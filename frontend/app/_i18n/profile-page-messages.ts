import type { Locale } from "./messages";

// Short names for the rows on Profile, and what each closed row says about itself.
const en = {
  account: "Your account", settings: "Settings", policies: "Privacy and terms",
  names: {
    details: "My details", text: "Text and language", look: "Look", sound: "Sound and voice", reminders: "Reminders",
    reading: "{Sadhu|Sadhvi} ji and quizzes", home: "Home page", permissions: "Permissions", milestones: "Milestones",
  },
  terms: "Terms of use",
  on: "On", off: "Off", count: "{count} on", every: "All cards", cards: "{count} of {total} cards",
  allowed: "All allowed", waiting: "Not asked yet", blocked: "Blocked: {names}", stopped: "Notifications blocked",
  deletes: "This removes your account and its data for good.",
};

export type ProfilePageMessages = typeof en;

export const profilePageMessages: Record<Locale, ProfilePageMessages> = {
  en,
  hi: {
    account: "आपका खाता", settings: "सेटिंग्स", policies: "गोपनीयता और नियम",
    names: {
      details: "मेरी जानकारी", text: "अक्षर और भाषा", look: "रूप", sound: "ध्वनि और आवाज़", reminders: "रिमाइंडर",
      reading: "{साधु|साध्वी} जी और प्रश्नोत्तरी", home: "होम पेज", permissions: "अनुमतियाँ", milestones: "उपलब्धियाँ",
    },
    terms: "उपयोग के नियम",
    on: "चालू", off: "बंद", count: "{count} चालू", every: "सभी कार्ड", cards: "{total} में से {count} कार्ड",
    allowed: "सबकी अनुमति है", waiting: "अभी पूछा नहीं गया", blocked: "बंद: {names}", stopped: "सूचनाएँ बंद हैं",
    deletes: "इससे आपका खाता और उसकी जानकारी हमेशा के लिए मिट जाती है।",
  },
  hinglish: {
    account: "Aapka account", settings: "Settings", policies: "Privacy aur terms",
    names: {
      details: "Meri details", text: "Text aur bhasha", look: "Look", sound: "Sound aur awaaz", reminders: "Reminders",
      reading: "{Sadhu|Sadhvi} ji aur quizzes", home: "Home page", permissions: "Permissions", milestones: "Milestones",
    },
    terms: "Terms of use",
    on: "On", off: "Off", count: "{count} on", every: "Saare cards", cards: "{total} mein se {count} cards",
    allowed: "Sab allowed", waiting: "Abhi poocha nahi gaya", blocked: "Blocked: {names}", stopped: "Notifications blocked",
    deletes: "Isse aapka account aur uska data hamesha ke liye delete ho jaata hai.",
  },
};
