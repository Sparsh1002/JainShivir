export const languages = {
  en: { href: "/", tag: "en", label: "English" },
  hi: { href: "/hi/", tag: "hi", label: "हिंदी" },
  hinglish: { href: "/hinglish/", tag: "hi-Latn", label: "Hinglish" },
} as const;

export type Locale = keyof typeof languages;
export const languageOrder = ["en", "hi", "hinglish"] as const satisfies readonly Locale[];
export const translatedLocales = languageOrder.filter((locale) => locale !== "en");

export type ApiMessages = {
  heading: string;
  button: string;
  idle: string;
  checking: string;
  connected: string;
  unavailable: string;
};

type Messages = {
  name: string;
  greeting: string;
  description: string;
  languageNavigation: string;
  skipToContent: string;
  api: ApiMessages;
};

export const messages: Record<Locale, Messages> = {
  en: {
    name: "Jain Shivir",
    greeting: "Jai Jinendra",
    description: "A simple space for children, families, and Shivir organizers.",
    languageNavigation: "Language",
    skipToContent: "Skip to main content",
    api: {
      heading: "API connection",
      button: "Check connection",
      idle: "Check that the web app can reach the backend.",
      checking: "Checking the connection...",
      connected: "Connected. The backend is running.",
      unavailable: "Could not reach the backend. Check that the API is running, then try again.",
    },
  },
  hi: {
    name: "जैन शिविर",
    greeting: "जय जिनेंद्र",
    description: "बच्चों, परिवारों और शिविर आयोजकों के लिए एक सरल ऐप।",
    languageNavigation: "भाषा",
    skipToContent: "मुख्य सामग्री पर जाएँ",
    api: {
      heading: "सर्वर से कनेक्शन",
      button: "कनेक्शन जाँचें",
      idle: "जाँचें कि ऐप सर्वर से जुड़ पा रहा है या नहीं।",
      checking: "कनेक्शन की जाँच हो रही है...",
      connected: "कनेक्शन हो गया। सर्वर चालू है।",
      unavailable: "सर्वर से कनेक्शन नहीं हुआ। देखें कि सर्वर चालू है, फिर दोबारा कोशिश करें।",
    },
  },
  hinglish: {
    name: "Jain Shivir",
    greeting: "Jai Jinendra",
    description: "Bachchon, parents aur Shivir organizers ke liye ek aasaan app.",
    languageNavigation: "Bhasha",
    skipToContent: "Seedha mukhya section par jaayein",
    api: {
      heading: "Server connection",
      button: "Connection check karein",
      idle: "Dekhein ki app server se connect ho pa raha hai.",
      checking: "Connection check ho raha hai...",
      connected: "Connect ho gaya. Server chal raha hai.",
      unavailable: "Server se connect nahi ho paaya. Server chal raha hai ya nahi dekhein, phir dobara try karein.",
    },
  },
};
