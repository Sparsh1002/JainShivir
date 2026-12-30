import type { Locale } from "./messages";

const en = {
  close: "Close", home: "Go to Home", profile: "Open profile",
  askWork: { thinking: "thinking about your question", ready: "your answer is ready" }, menuSmall: "Smaller menu", menuFull: "Wider menu",
  search: "Search", placeholder: "Search pages, quizzes, books, or questions", results: "{count} results",
  none: "Nothing matches. Try a shorter word, or ask {Sadhu|Sadhvi} ji.", ask: "Ask {Sadhu|Sadhvi} ji: “{text}”",
  groups: { pages: "Pages", today: "Daily practice", tools: "Your tools", settings: "Settings", quizzes: "Quizzes", library: "Books and videos", help: "Questions" },
  settings: { language: "Language", look: "Light or dark look", text: "Text size", voice: "Reading voice", music: "Opening music", reminders: "Reminders", photo: "Photo or avatar", sounds: "Sounds and vibration", calm: "Calm motion", background: "Moving background", reading: "What is remembered, and keeping the screen on", home: "What Home shows", storage: "Downloads", permissions: "Permissions: location, microphone, notifications", details: "My details", devices: "Signed-in devices", milestones: "Milestones" },
  today: { gatha: "Verse of the day", sadhana: "Sadhana checklist", sun: "Pachkhan times", jaap: "Navkar jaap", samayik: "Samayik", vows: "Five vows" },
  samayikCard: "48 quiet minutes",
  samayik: {
    begin: "Begin", sure: "End now?", stay: "Keep going", stop: "Yes, end", back: "Go back",
    ends: "Ends at {time}", focus: "Full screen",
  },
};

export type ShellMessages = typeof en;

export const shellMessages: Record<Locale, ShellMessages> = {
  en,
  hi: {
    close: "बंद करें", home: "होम पर जाएँ", profile: "प्रोफ़ाइल खोलें",
    askWork: { thinking: "आपके प्रश्न पर विचार हो रहा है", ready: "आपका उत्तर तैयार है" }, menuSmall: "मेनू छोटा करें", menuFull: "मेनू बड़ा करें",
    search: "खोजें", placeholder: "पेज, प्रश्नोत्तरी, पुस्तक या सवाल खोजें", results: "{count} परिणाम",
    none: "कुछ नहीं मिला। छोटा शब्द लिखें, या {साधु|साध्वी} जी से पूछें।", ask: "{साधु|साध्वी} जी से पूछें: “{text}”",
    groups: { pages: "पेज", today: "रोज़ की साधना", tools: "आपके काम", settings: "सेटिंग्स", quizzes: "प्रश्नोत्तरी", library: "पुस्तकें और वीडियो", help: "सवाल-जवाब" },
    settings: { language: "भाषा", look: "हल्का या गहरा रूप", text: "अक्षरों का आकार", voice: "पढ़ने की आवाज़", music: "शुरुआती संगीत", reminders: "रिमाइंडर", photo: "फ़ोटो या अवतार", sounds: "ध्वनि और कंपन", calm: "शांत स्क्रीन", background: "चलती पृष्ठभूमि", reading: "याद रखी बातें और चालू स्क्रीन", home: "होम पर क्या दिखे", storage: "डाउनलोड", permissions: "अनुमतियाँ: लोकेशन, माइक, सूचनाएँ", details: "मेरी जानकारी", devices: "लॉगिन किए हुए डिवाइस", milestones: "उपलब्धियाँ" },
    today: { gatha: "आज की गाथा", sadhana: "साधना सूची", sun: "पच्चक्खाण का समय", jaap: "नवकार जाप", samayik: "सामायिक", vows: "पाँच व्रत" },
    samayikCard: "48 मिनट की शांति",
    samayik: {
      begin: "शुरू करें", sure: "अभी समाप्त करें?", stay: "जारी रखें", stop: "हाँ, समाप्त करें", back: "वापस जाएँ",
      ends: "{time} पर पूर्ण होगी", focus: "पूरी स्क्रीन",
    },
  },
  hinglish: {
    close: "Band karein", home: "Home par jaayein", profile: "Profile kholein",
    askWork: { thinking: "aapke sawaal par vichaar ho raha hai", ready: "aapka answer taiyaar hai" }, menuSmall: "Menu chhota karein", menuFull: "Menu bada karein",
    search: "Khojein", placeholder: "Page, quiz, book ya sawaal khojein", results: "{count} results",
    none: "Kuch nahi mila. Chhota shabd likhein, ya {Sadhu|Sadhvi} ji se poochein.", ask: "Ask {Sadhu|Sadhvi} ji: “{text}”",
    groups: { pages: "Pages", today: "Roz ki sadhana", tools: "Aapke kaam", settings: "Settings", quizzes: "Quizzes", library: "Books aur videos", help: "Sawaal-jawaab" },
    settings: { language: "Bhasha", look: "Light ya dark look", text: "Text size", voice: "Padhne ki awaaz", music: "Opening music", reminders: "Reminders", photo: "Photo ya avatar", sounds: "Sounds aur vibration", calm: "Shaant screen", background: "Chalta background", reading: "Yaad rakhi baatein aur screen on rakhna", home: "Home par kya dikhe", storage: "Downloads", permissions: "Permissions: location, microphone, notifications", details: "Meri details", devices: "Signed-in devices", milestones: "Milestones" },
    today: { gatha: "Aaj ki gatha", sadhana: "Sadhana checklist", sun: "Pachkhan ka samay", jaap: "Navkar jaap", samayik: "Samayik", vows: "Paanch vrat" },
    samayikCard: "48 minute ki shaanti",
    samayik: {
      begin: "Shuru karein", sure: "Abhi samaapt karein?", stay: "Jaari rakhein", stop: "Haan, samaapt", back: "Wapas jaayein",
      ends: "{time} par poori hogi", focus: "Full screen",
    },
  },
};