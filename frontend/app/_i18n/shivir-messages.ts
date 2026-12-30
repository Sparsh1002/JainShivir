import type { Locale } from "./messages";

const en = {
  heading: "My Shivir", noDates: "Dates will be announced soon", day: "Day {day} of {days}", today: "Starts today", soon: "Starts in {days} days", tomorrow: "Starts tomorrow", over: "Finished",
  none: "You are not in a Shivir yet", noneText: "Ask the Shivir organizer to add you. Parents connect to their child in Family. Until then, the library, practice, and Ask {Sadhu|Sadhvi} ji are open to you.",
};

export const shivirMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    heading: "मेरा शिविर", noDates: "तारीखें जल्द बताई जाएँगी", day: "{days} में से दिन {day}", today: "आज से शुरू", soon: "{days} दिन बाद शुरू", tomorrow: "कल से शुरू", over: "पूरा हुआ",
      none: "आप अभी किसी शिविर में नहीं हैं", noneText: "शिविर के आयोजक से कहें कि वे आपको जोड़ें। माता-पिता ‘परिवार’ में अपने बच्चे से जुड़ सकते हैं। तब तक पुस्तकालय, अभ्यास और ‘{साधु|साध्वी} जी से पूछें’ आपके लिए खुले हैं।",
  },
  hinglish: {
    heading: "Mera Shivir", noDates: "Dates jaldi batayi jayengi", day: "{days} mein se din {day}", today: "Aaj se shuru", soon: "{days} din baad shuru", tomorrow: "Kal se shuru", over: "Poora hua",
      none: "Aap abhi kisi Shivir mein nahi hain", noneText: "Shivir ke organizer se kahein ki woh aapko jodein. Parents Family mein apne bachche se jud sakte hain. Tab tak library, practice aur Ask {Sadhu|Sadhvi} ji aapke liye khule hain.",
  },
};
