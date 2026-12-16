import { attendanceMessages, type AttendanceMessages } from "./attendance-messages";
import type { Locale } from "./messages";

const tapOverrides: Record<Locale, Partial<AttendanceMessages>> = {
  en: {
    heading: "Daily Tap",
    date: "Tap date",
    roster: "Daily Tap roster",
    instructions: "Choose one primary Tap per child for this date. Select No Tap recorded to clear an entry.",
    unmarked: "No Tap recorded",
    loading: "Loading Tap entries...",
    loadFailed: "Could not load Tap entries. Try again.",
    noAccess: "Tap tracking is unavailable for this Shivir. Check your access and that the API is up to date.",
    save: "Save Tap entries",
    saving: "Saving Tap entries...",
    saved: "Tap entries saved.",
    conflict: "Someone else updated the selected children’s Tap entries. Review the latest entries before trying again.",
    latest: "Latest saved Tap",
    review: "Review latest entries",
    reviewed: "Latest entries loaded. Check your selections before saving again.",
  },
  hi: {
    heading: "दैनिक तप",
    date: "तप की तारीख",
    roster: "दैनिक तप की सूची",
    instructions: "इस तारीख के लिए हर बच्चे का एक मुख्य तप चुनें। दर्ज तप हटाने के लिए “कोई तप दर्ज नहीं” चुनें।",
    unmarked: "कोई तप दर्ज नहीं",
    loading: "तप की सूची लोड हो रही है...",
    loadFailed: "तप की सूची लोड नहीं हुई। फिर कोशिश करें।",
    noAccess: "इस शिविर में तप दर्ज करना उपलब्ध नहीं है। अपनी अनुमति और एपीआई का संस्करण जाँचें।",
    save: "तप सहेजें",
    saving: "तप सहेज रहे हैं...",
    saved: "तप सहेज लिए गए।",
    conflict: "किसी और ने चुने गए बच्चों का तप बदला है। फिर कोशिश करने से पहले नई प्रविष्टियाँ देखें।",
    latest: "अभी सहेजा गया तप",
    review: "नई प्रविष्टियाँ देखें",
    reviewed: "नई प्रविष्टियाँ लोड हो गई हैं। फिर सहेजने से पहले अपना चुना हुआ तप जाँचें।",
  },
  hinglish: {
    heading: "Daily Tap",
    date: "Tap ki tareekh",
    roster: "Daily Tap list",
    instructions: "Is tareekh ke liye har bachche ka ek main Tap chunein. Entry hatane ke liye Koi Tap record nahi hai chunein.",
    unmarked: "Koi Tap record nahi hai",
    loading: "Tap entries load ho rahi hain...",
    loadFailed: "Tap entries load nahi hui. Dobara try karein.",
    noAccess: "Is Shivir mein Tap tracking available nahi hai. Apna access aur API version check karein.",
    save: "Tap entries save karein",
    saving: "Tap entries save ho rahi hain...",
    saved: "Tap entries save ho gayi hain.",
    conflict: "Kisi aur ne selected bachchon ki Tap entries badli hain. Phir try karne se pehle nayi entries dekhein.",
    latest: "Latest saved Tap",
    review: "Nayi entries dekhein",
    reviewed: "Nayi entries load ho gayi hain. Dobara save karne se pehle apni selections check karein.",
  },
};

export function tapMessages(locale: Locale) {
  return { ...attendanceMessages[locale], ...tapOverrides[locale] };
}
