import type { Locale } from "./messages";

const en = {
  // "{his|hers}": see teacher.ts.
  views: { home: "Home", shivir: "Shivir", quizzes: "Quizzes", library: "Library", family: "Family", dashboard: "Dashboard", staff: "Users and roles", activity: "Audit trail", feedback: "Feedback", guide: "Ask {Sadhu|Sadhvi} ji", help: "Help", profile: "Profile" },
  nav: { home: "Home", shivir: "Shivir", quizzes: "Quizzes", library: "Library", family: "Family", dashboard: "Dashboard", staff: "Users", activity: "Audit", feedback: "Feedback", guide: "Ask {Sadhu|Sadhvi} ji", help: "Help", profile: "Profile" },
  navigation: "Workspace navigation",
  intro: {
    quizzes: "Live and timed quizzes, results, and leaders",
    library: "Videos, books, and PDFs to read and watch",
   
    home: "What would you like to do today?",
    shivir: "Your Shivir, its dates, and its programme",
    family: "Your children’s Shivir journey",
    dashboard: "How your Shivir is going, at a glance",
    staff: "Search for a person, then give or remove a role",
    activity: "Who did what across the app, with date and time",
    feedback: "Messages people have sent from the app",
    guide: "Ask, talk, and learn about Jain dharma",
    help: "Common questions, privacy, and terms",
    profile: "Your account and app settings",
  },
  open: "Quick actions", live: "Live quiz",
  samayik: {
    heading: "Samayik",
    intro: "Sit quietly for 48 minutes.",
    start: "Begin Samayik",
    end: "End early",
    again: "Begin again",
    silence: "Stop sound",
    remaining: "Time remaining",
    complete: "Complete. Michchhami Dukkadam.",
    doneTitle: "Samayik complete",
    doneBody: "Michchhami Dukkadam.",
  },
  vows: {
    heading: "The five vows",
    items: [
      { name: "Ahimsa", line: "Cause no hurt in thought, word, or action." },
      { name: "Satya", line: "Speak the truth, and speak it kindly." },
      { name: "Asteya", line: "Take only what is given." },
      { name: "Brahmacharya", line: "Practise restraint over the senses." },
      { name: "Aparigraha", line: "Hold on to less than you could." },
    ],
  },
};

export type ExperienceMessages = typeof en;

export const experienceMessages: Record<Locale, ExperienceMessages> = {
  en,
  hi: {
    views: { home: "होम", shivir: "शिविर", quizzes: "प्रश्नोत्तरी", library: "पुस्तकालय", family: "परिवार", dashboard: "डैशबोर्ड", staff: "लोग और ज़िम्मेदारियाँ", activity: "ऑडिट ट्रेल", feedback: "सुझाव और संदेश", guide: "{साधु|साध्वी} जी से पूछें", help: "सहायता", profile: "प्रोफ़ाइल" },
    nav: { home: "होम", shivir: "शिविर", quizzes: "प्रश्नोत्तरी", library: "पुस्तकालय", family: "परिवार", dashboard: "डैशबोर्ड", staff: "लोग", activity: "ऑडिट", feedback: "संदेश", guide: "{साधु|साध्वी} जी से पूछें", help: "सहायता", profile: "प्रोफ़ाइल" },
    navigation: "मुख्य मेनू",
    intro: {
      quizzes: "लाइव और समय वाली प्रश्नोत्तरी, परिणाम और रैंकिंग",
      library: "पढ़ने और देखने के लिए वीडियो, पुस्तकें और PDF",
     
      home: "आज आप क्या करना चाहेंगे?",
      shivir: "आपका शिविर, तारीखें और कार्यक्रम",
      family: "आपके बच्चों की शिविर यात्रा",
      dashboard: "शिविर का हाल, एक नज़र में",
      staff: "व्यक्ति को खोजें, फिर ज़िम्मेदारी दें या हटाएँ",
      activity: "ऐप में किसने क्या किया, तारीख और समय के साथ",
      feedback: "ऐप से लोगों के भेजे हुए संदेश",
      guide: "जैन धर्म के बारे में पूछें, बात करें और सीखें",
      help: "सामान्य प्रश्न, गोपनीयता और शर्तें",
      profile: "आपका खाता और ऐप की सेटिंग्स",
    },
    open: "मुख्य काम", live: "लाइव प्रश्नोत्तरी",
    samayik: {
      heading: "सामायिक",
      intro: "48 मिनट शांति से बैठें।",
      start: "सामायिक शुरू करें",
      end: "पहले समाप्त करें",
      again: "फिर शुरू करें",
      silence: "ध्वनि बंद करें",
      remaining: "बचा हुआ समय",
      complete: "पूर्ण हुई। मिच्छामि दुक्कडम्।",
      doneTitle: "सामायिक पूर्ण हुई",
      doneBody: "मिच्छामि दुक्कडम्।",
    },
    vows: {
      heading: "पाँच व्रत",
      items: [
        { name: "अहिंसा", line: "मन, वचन और काया से किसी जीव को दुख न दें।" },
        { name: "सत्य", line: "सच बोलें, और मधुरता से बोलें।" },
        { name: "अचौर्य", line: "बिना दिया हुआ कुछ न लें।" },
        { name: "ब्रह्मचर्य", line: "अपनी इंद्रियों पर संयम रखें।" },
        { name: "अपरिग्रह", line: "ज़रूरत से ज़्यादा संग्रह न करें।" },
      ],
    },
  },
  hinglish: {
    views: { home: "Home", shivir: "Shivir", quizzes: "Quizzes", library: "Library", family: "Family", dashboard: "Dashboard", staff: "Users aur roles", activity: "Audit trail", feedback: "Feedback", guide: "Ask {Sadhu|Sadhvi} ji", help: "Help", profile: "Profile" },
    nav: { home: "Home", shivir: "Shivir", quizzes: "Quizzes", library: "Library", family: "Family", dashboard: "Dashboard", staff: "Users", activity: "Audit", feedback: "Feedback", guide: "Ask {Sadhu|Sadhvi} ji", help: "Help", profile: "Profile" },
    navigation: "Workspace navigation",
    intro: {
      quizzes: "Live aur timed quizzes, results aur leaders",
      library: "Padhne aur dekhne ke liye videos, books aur PDFs",
     
      home: "Aaj aap kya karna chahenge?",
      shivir: "Aapka Shivir, dates aur programme",
      family: "Aapke bachchon ki Shivir yatra",
      dashboard: "Shivir ka haal, ek nazar mein",
      staff: "Vyakti ko dhoondhein, phir role dein ya hatayein",
      activity: "App mein kisne kya kiya, date aur time ke saath",
      feedback: "App se logon ke bheje hue messages",
      guide: "Jain dharm ke baare mein poochein, baat karein aur seekhein",
      help: "Common sawaal, privacy aur terms",
      profile: "Aapka account aur app settings",
    },
    open: "Quick actions", live: "Live quiz",
    samayik: {
      heading: "Samayik",
      intro: "48 minute shaanti se baithein.",
      start: "Samayik shuru karein",
      end: "Samaapt karein",
      again: "Phir shuru karein",
      silence: "Sound band karein",
      remaining: "Bacha hua samay",
      complete: "Poori hui. Michchhami Dukkadam.",
      doneTitle: "Samayik poori hui",
      doneBody: "Michchhami Dukkadam.",
    },
    vows: {
      heading: "Paanch vrat",
      items: [
        { name: "Ahimsa", line: "Mann, vachan aur kaya se kisi jeev ko dukh na dein." },
        { name: "Satya", line: "Sach bolein, aur madhurta se bolein." },
        { name: "Asteya", line: "Bina diya hua kuch na lein." },
        { name: "Brahmacharya", line: "Apni indriyon par sanyam rakhein." },
        { name: "Aparigraha", line: "Zaroorat se zyada sangrah na karein." },
      ],
    },
  },
};
