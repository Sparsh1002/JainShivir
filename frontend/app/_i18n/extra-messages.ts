import type { Locale } from "./messages";

const en = {
  comfort: {
    textSize: "Text size", letter: "Aa", sizes: { normal: "Normal", large: "Large", larger: "Larger" },
    contrast: { label: "Clearer text", hint: "Darker letters and stronger lines, for weak eyes or bright sun" },
    calm: { label: "Calm motion", hint: "Stop moving backgrounds and animations" },
    music: { label: "Music on opening", hint: "Plays once, only on the sign-in page and Home. It stops when you open anything else.", off: "Off", tune: "Soft music", navkar: "Navkar Mantra" },
    voice: { label: "Reading voice", hint: "Default is the woman’s voice. Use this for today’s verse, quizzes, Navkar, and other read-aloud outside chat. In AI chat, Sadhu ji always uses the man’s voice and Sadhvi ji the woman’s.", test: "Listen", sample: "Jai Jinendra! Ahimsa means causing no hurt in thought, word, or action." },
    sound: { label: "Sounds", hint: "Soft tones for quizzes, beads, and Samayik" },
    vibration: { label: "Vibration", hint: "A light tap on phones that support it" },
    awake: { label: "Keep screen on", hint: "During a Samayik or a quiz" },
  },
  data: { download: "Download my details" },

  library: {
    search: "Search the library", all: "All", saved: "Saved", save: "Save {title}", unsave: "Remove {title} from saved", results: "{count} shown",
    noMatch: "Nothing matches. Try another word or type.",
  },
  attendance: {
    summary: "Counts for the children on this page", find: "Find a name on this page", noMatch: "No name on this page matches.",
    allPresent: "Mark the rest present", marked: "Marked", unmarked: "Unmarked",
  },
  roleHints: {
    organizer: "Registers children and records attendance and daily Tap.",
    quiz_admin: "Creates and publishes timed quizzes. Cannot see child records.",
    live_host: "Creates and runs live quizzes. Cannot see child records.",
    shivir_admin: "Manages everything in this Shivir: children, attendance, Tap, programme, notices, and library approvals.",
  },
  jaap: {
    heading: "Navkar jaap", intro: "Tap once for each Navkar.", count: "Count one Navkar", malas: "{count} malas today", one: "1 mala today", undo: "Undo", reset: "Start again",
    done: "One mala complete. Anumodana!", listen: "Listen to Navkar", play: "Play", pause: "Pause", repeat: "Repeat", slower: "Slower", tapLine: "Tap a line to hear it.", silent: "The sound could not play. Check your internet and try again.", stop: "Stop", focus: "Full screen", anywhere: "Tap anywhere to count.",
  },
  sun: {
    heading: "Today’s pachkhan times", all: "All of today’s times", intro: "Worked out on your device from sunrise and sunset where you are.", find: "Use my location", finding: "Finding your location...",
    next: "Next", left: "{hours} h {minutes} min left", minutesLeft: "{minutes} min left", reminder: "Remind me daily", polar: "There is no sunrise or sunset here today.",
    note: "Times can differ a little between traditions. Follow the times your sangh gives.",
    names: { sunrise: "Sunrise", navkarsi: "Navkarsi", porsi: "Porsi", sadhPorsi: "Sadh Porsi", purimaddh: "Purimaddh", avaddh: "Avaddh", sunset: "Chauvihar (sunset)" },
  },
};

export type ExtraMessages = typeof en;

export const extraMessages: Record<Locale, ExtraMessages> = {
  en,
  hi: {
    comfort: {
      textSize: "अक्षरों का आकार", letter: "अ", sizes: { normal: "सामान्य", large: "बड़ा", larger: "और बड़ा" },
      contrast: { label: "साफ़ अक्षर", hint: "गहरे अक्षर और साफ़ रेखाएँ, कमज़ोर नज़र या तेज़ धूप के लिए" },
      calm: { label: "शांत स्क्रीन", hint: "हिलती पृष्ठभूमि और एनिमेशन रोकें" },
      music: { label: "ऐप खुलने पर संगीत", hint: "केवल लॉगिन पेज और होम पर, एक बार बजता है। कुछ और खोलते ही रुक जाता है।", off: "बंद", tune: "मधुर धुन", navkar: "नवकार मंत्र" },
      voice: { label: "पढ़ने की आवाज़", hint: "डिफ़ॉल्ट महिला की आवाज़ है। गाथा, प्रश्नोत्तरी, नवकार और चैट के बाहर के पाठ इसी से सुनेंगे। चैट में साधु जी पुरुष की आवाज़ में और साध्वी जी महिला की आवाज़ में बोलते हैं।", test: "सुनें", sample: "जय जिनेन्द्र! अहिंसा यानी मन, वचन और काया से किसी को दुख न देना।" },
      sound: { label: "ध्वनि", hint: "प्रश्नोत्तरी, माला और सामायिक के लिए हल्की ध्वनि" },
      vibration: { label: "कंपन", hint: "जिन फ़ोन में सुविधा है, उनमें हल्का कंपन" },
      awake: { label: "स्क्रीन चालू रखें", hint: "सामायिक या प्रश्नोत्तरी के समय" },
    },
    data: { download: "मेरी जानकारी डाउनलोड करें" },

    library: {
      search: "पुस्तकालय में खोजें", all: "सभी", saved: "सहेजे हुए", save: "{title} सहेजें", unsave: "{title} को सहेजे हुए से हटाएँ", results: "{count} दिख रहे हैं",
      noMatch: "कुछ नहीं मिला। दूसरा शब्द या प्रकार चुनें।",
    },
    attendance: {
      summary: "इस पेज के बच्चों की गिनती", find: "इस पेज पर नाम खोजें", noMatch: "इस पेज पर ऐसा कोई नाम नहीं है।",
      allPresent: "बाकी सबको उपस्थित करें", marked: "दर्ज", unmarked: "बाकी",
    },
    roleHints: {
      organizer: "बच्चों का पंजीकरण, उपस्थिति और दैनिक तप दर्ज करते हैं।",
      quiz_admin: "समय वाली प्रश्नोत्तरी बनाते और प्रकाशित करते हैं। बच्चों के रिकॉर्ड नहीं देख सकते।",
      live_host: "लाइव प्रश्नोत्तरी बनाते और चलाते हैं। बच्चों के रिकॉर्ड नहीं देख सकते।",
      shivir_admin: "इस शिविर का सब कुछ सँभालते हैं: बच्चे, उपस्थिति, तप, कार्यक्रम, सूचनाएँ और पुस्तकालय की स्वीकृति।",
    },
    jaap: {
      heading: "नवकार जाप", intro: "हर नवकार पर एक बार दबाएँ।", count: "एक नवकार गिनें", malas: "आज {count} मालाएँ", one: "आज 1 माला", undo: "एक कम करें", reset: "फिर से शुरू करें",
      done: "एक माला पूरी हुई। अनुमोदना!", listen: "नवकार सुनें", play: "चलाएँ", pause: "रोकें", repeat: "दोहराएँ", slower: "धीरे", tapLine: "सुनने के लिए कोई पंक्ति दबाएँ।", silent: "आवाज़ नहीं चल सकी। इंटरनेट देखें और फिर से कोशिश करें।", stop: "रोकें", focus: "पूरी स्क्रीन", anywhere: "गिनने के लिए कहीं भी दबाएँ।",
    },
    sun: {
      heading: "आज के पच्चक्खाण का समय", all: "आज के सभी समय", intro: "आपकी जगह के सूर्योदय और सूर्यास्त से, आपके डिवाइस पर ही निकाला जाता है।", find: "मेरी जगह से निकालें", finding: "जगह खोज रहे हैं...",
      next: "अगला", left: "{hours} घंटे {minutes} मिनट बाकी", minutesLeft: "{minutes} मिनट बाकी", reminder: "रोज़ याद दिलाएँ", polar: "आज यहाँ सूर्योदय या सूर्यास्त नहीं है।",
      note: "अलग-अलग परंपराओं में समय थोड़ा अलग हो सकता है। अपने संघ के समय को मानें।",
      names: { sunrise: "सूर्योदय", navkarsi: "नवकारसी", porsi: "पोरसी", sadhPorsi: "साढ़ पोरसी", purimaddh: "पुरिमड्ढ", avaddh: "अवड्ढ", sunset: "चौविहार (सूर्यास्त)" },
    },
  },
  hinglish: {
    comfort: {
      textSize: "Text size", letter: "Aa", sizes: { normal: "Normal", large: "Bada", larger: "Aur bada" },
      contrast: { label: "Saaf akshar", hint: "Gehre akshar aur saaf lines, kamzor nazar ya tez dhoop ke liye" },
      calm: { label: "Shaant screen", hint: "Hilta background aur animations rokein" },
      music: { label: "App khulne par music", hint: "Sirf sign-in page aur Home par, ek baar bajta hai. Kuch aur kholte hi ruk jaata hai.", off: "Off", tune: "Madhur dhun", navkar: "Navkar Mantra" },
      voice: { label: "Padhne ki awaaz", hint: "Default mahila ki awaaz hai. Gatha, quiz, Navkar aur chat ke bahar ka path isi se sunenge. Chat mein Sadhu ji purush ki awaaz mein aur Sadhvi ji mahila ki awaaz mein bolte hain.", test: "Sunein", sample: "Jai Jinendra! Ahimsa yaani mann, vachan aur kaya se kisi ko dukh na dena." },
      sound: { label: "Sounds", hint: "Quiz, mala aur Samayik ke liye halki awaaz" },
      vibration: { label: "Vibration", hint: "Support karne wale phones par halka vibration" },
      awake: { label: "Screen on rakhein", hint: "Samayik ya quiz ke samay" },
    },
    data: { download: "Meri details download karein" },

    library: {
      search: "Library mein khojein", all: "Sabhi", saved: "Saved", save: "{title} save karein", unsave: "{title} ko saved se hataayein", results: "{count} dikh rahe hain",
      noMatch: "Kuch nahi mila. Doosra shabd ya type chunein.",
    },
    attendance: {
      summary: "Is page ke bachchon ki ginti", find: "Is page par naam khojein", noMatch: "Is page par aisa koi naam nahi hai.",
      allPresent: "Baaki sabko present karein", marked: "Marked", unmarked: "Baaki",
    },
    roleHints: {
      organizer: "Bachchon ka registration, attendance aur daily Tap record karte hain.",
      quiz_admin: "Timed quizzes banate aur publish karte hain. Bachchon ke records nahi dekh sakte.",
      live_host: "Live quizzes banate aur chalate hain. Bachchon ke records nahi dekh sakte.",
      shivir_admin: "Is Shivir ka sab kuch sambhalte hain: bachche, attendance, Tap, programme, notices aur library approvals.",
    },
    jaap: {
      heading: "Navkar jaap", intro: "Har Navkar par ek baar tap karein.", count: "Ek Navkar ginein", malas: "Aaj {count} mala", one: "Aaj 1 mala", undo: "Ek kam karein", reset: "Phir se shuru karein",
      done: "Ek mala poori hui. Anumodana!", listen: "Navkar sunein", play: "Chalayein", pause: "Rokein", repeat: "Dohrayein", slower: "Dheere", tapLine: "Sunne ke liye koi line tap karein.", silent: "Awaaz nahi chal saki. Internet dekhein aur phir se koshish karein.", stop: "Rokein", focus: "Full screen", anywhere: "Ginne ke liye kahin bhi tap karein.",
    },
    sun: {
      heading: "Aaj ke pachkhan ka samay", all: "Aaj ke sabhi samay", intro: "Aapki jagah ke sunrise aur sunset se, aapke device par hi nikala jaata hai.", find: "Meri location se nikalein", finding: "Location khoj rahe hain...",
      next: "Agla", left: "{hours} ghante {minutes} minute baaki", minutesLeft: "{minutes} minute baaki", reminder: "Roz yaad dilayein", polar: "Aaj yahan sunrise ya sunset nahi hai.",
      note: "Alag paramparaon mein samay thoda alag ho sakta hai. Apne sangh ke samay ko maanein.",
      names: { sunrise: "Sunrise", navkarsi: "Navkarsi", porsi: "Porsi", sadhPorsi: "Sadh-porsi", purimaddh: "Purimaddh", avaddh: "Avaddh", sunset: "Chauvihar (sunset)" },
    },
  },
};
