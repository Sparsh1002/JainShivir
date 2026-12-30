import type { Locale } from "./messages";

const en = {
  loading: "Loading...", failed: "Could not load your details. Check your connection and try again.",
  close: "Close", save: "Save", saving: "Saving...", saved: "Saved", unavailable: "That did not work. Please try again.",
  add: "Add", editAll: "Edit all",
  progress: { text: "{done} of {total} done", complete: "Your profile is complete!" },
  stats: { quizzes: "quizzes finished", since: "Member since" },
  groups: { personal: "Personal details", contact: "Contact and sign-in", more: "More sections" },
  milestones: { quizzes: "{count} quizzes", oneQuiz: "First quiz", days: "{count} learning days", reached: "Reached", next: "{done} of {count}" },
  fields: { photo: "Photo", name: "Name", about: "About you", birthDate: "Date of birth", place: "City and state", email: "Email", phone: "Mobile number" },
  hints: {
    name: "Shivir staff may see this name.",
    about: "A short line about you, such as a favourite stavan or how you help.",
    birthDate: "Accounts are for people aged 18 or older.",
    contact: "For contact only. It can’t be used to sign in until it is verified.",
    private: "Only you can see your photo, about line, date of birth, and place.",
  },
  left: "{count} left",
  verified: "Verified", notVerified: "Contact only",
  devices: {
    label: "Signed-in devices", one: "Only this device", other: "This device and {count} more",
    signOut: "Sign out others", done: "Other devices are signed out",
  },
  reminders: { label: "Notifications on this device", off: "Quizzes, notices, events, and your daily reminders", on: "On for this device" },
  privacy: "How we use your details",
  errors: {
    invalid_name: "Enter your name.", invalid_about: "Keep this to 160 characters.", invalid_birth_date: "Enter a valid date for someone aged 18 or older.",
    invalid_location: "Choose a state and a city in that state.", invalid_email: "Enter a valid email address.", invalid_phone: "Enter a valid mobile number.",
  },
  photo: {
    heading: "Profile photo", change: "Change profile photo", camera: "Take a photo", gallery: "Choose a photo", remove: "Remove photo", removed: "Photo removed",
    crop: "Position your photo",
    cropHint: "Drag to move. Pinch or use the slider to zoom.", area: "Photo position. Use the arrow keys to move it.", zoom: "Zoom", turn: "Turn", back: "Back", use: "Use this photo",
    unreadable: "This photo could not be opened. Try a JPG or PNG.",
    colors: { home: "orange", shivir: "green", quizzes: "purple", library: "blue", family: "pink", staff: "teal" },
  },
  upNext: { live: "Live now", open: "Open now", join: "Join", play: "Play", resume: "Continue" },
};

export type AccountMessages = typeof en;

export const accountMessages: Record<Locale, AccountMessages> = {
  en,
  hi: {
    loading: "खुल रहा है...", failed: "आपकी जानकारी नहीं खुल पाई। इंटरनेट देखकर फिर कोशिश करें।",
    close: "बंद करें", save: "सहेजें", saving: "सहेजा जा रहा है...", saved: "सहेज लिया गया", unavailable: "यह नहीं हो सका। फिर कोशिश करें।",
    add: "जोड़ें", editAll: "सब बदलें",
    progress: { text: "{total} में से {done} पूरे", complete: "आपकी प्रोफ़ाइल पूरी हो गई!" },
    stats: { quizzes: "प्रश्नोत्तरी पूरी कीं", since: "सदस्य बने" },
    groups: { personal: "निजी जानकारी", contact: "संपर्क और लॉगिन", more: "अन्य भाग" },
    milestones: { quizzes: "{count} प्रश्नोत्तरी", oneQuiz: "पहली प्रश्नोत्तरी", days: "सीखने के {count} दिन", reached: "हासिल", next: "{count} में से {done}" },
    fields: { photo: "फ़ोटो", name: "नाम", about: "आपके बारे में", birthDate: "जन्मतिथि", place: "शहर और राज्य", email: "ईमेल", phone: "मोबाइल नंबर" },
    hints: {
      name: "यह नाम शिविर के कार्यकर्ताओं को दिख सकता है।",
      about: "अपने बारे में एक छोटी पंक्ति, जैसे प्रिय स्तवन या आप कैसे मदद करते हैं।",
      birthDate: "खाता 18 वर्ष या उससे अधिक उम्र के लोगों के लिए है।",
      contact: "यह केवल संपर्क के लिए है। सत्यापन के बिना इससे लॉगिन नहीं होगा।",
      private: "आपकी फ़ोटो, परिचय, जन्मतिथि और स्थान केवल आपको दिखते हैं।",
    },
    left: "{count} बाकी",
    verified: "सत्यापित", notVerified: "केवल संपर्क",
    devices: {
      label: "लॉगिन किए हुए डिवाइस", one: "केवल यह डिवाइस", other: "यह डिवाइस और {count} अन्य",
      signOut: "बाकी से लॉगआउट करें", done: "बाकी डिवाइस लॉगआउट हो गए",
    },
    reminders: { label: "इस डिवाइस के नोटिफ़िकेशन", off: "प्रश्नोत्तरी, सूचनाएँ, कार्यक्रम और आपके रिमाइंडर", on: "इस डिवाइस पर चालू हैं" },
    privacy: "आपकी जानकारी का उपयोग",
    errors: {
      invalid_name: "अपना नाम लिखें।", invalid_about: "इसे 160 अक्षरों तक रखें।", invalid_birth_date: "18 वर्ष या अधिक उम्र की सही जन्मतिथि चुनें।",
      invalid_location: "राज्य और उसी राज्य का शहर चुनें।", invalid_email: "सही ईमेल पता लिखें।", invalid_phone: "सही मोबाइल नंबर लिखें।",
    },
    photo: {
      heading: "प्रोफ़ाइल फ़ोटो", change: "प्रोफ़ाइल फ़ोटो बदलें", camera: "फ़ोटो खींचें", gallery: "फ़ोटो चुनें", remove: "फ़ोटो हटाएँ", removed: "फ़ोटो हटा दी गई",
      crop: "फ़ोटो को सही जगह रखें",
      cropHint: "खिसकाने के लिए खींचें। ज़ूम के लिए दो उँगलियाँ या स्लाइडर इस्तेमाल करें।", area: "फ़ोटो की जगह। खिसकाने के लिए तीर वाली कुंजियाँ दबाएँ।", zoom: "ज़ूम", turn: "घुमाएँ", back: "वापस", use: "यही फ़ोटो लगाएँ",
      unreadable: "यह फ़ोटो नहीं खुल सकी। JPG या PNG चुनें।",
      colors: { home: "नारंगी", shivir: "हरा", quizzes: "बैंगनी", library: "नीला", family: "गुलाबी", staff: "फ़िरोज़ी" },
    },
    upNext: { live: "अभी लाइव", open: "अभी खुली है", join: "जुड़ें", play: "खेलें", resume: "जारी रखें" },
  },
  hinglish: {
    loading: "Load ho raha hai...", failed: "Aapki details load nahi hui. Connection check karke phir koshish karein.",
    close: "Band karein", save: "Save karein", saving: "Save ho raha hai...", saved: "Save ho gaya", unavailable: "Yeh nahi ho saka. Phir koshish karein.",
    add: "Jodein", editAll: "Sab badlein",
    progress: { text: "{total} mein se {done} poore", complete: "Aapki profile poori ho gayi!" },
    stats: { quizzes: "quizzes poore kiye", since: "Member bane" },
    groups: { personal: "Personal details", contact: "Contact aur sign-in", more: "Aur sections" },
    milestones: { quizzes: "{count} quizzes", oneQuiz: "Pehla quiz", days: "Seekhne ke {count} din", reached: "Poora hua", next: "{count} mein se {done}" },
    fields: { photo: "Photo", name: "Naam", about: "Aapke baare mein", birthDate: "Date of birth", place: "City aur state", email: "Email", phone: "Mobile number" },
    hints: {
      name: "Yeh naam Shivir staff ko dikh sakta hai.",
      about: "Apne baare mein ek chhoti line, jaise favourite stavan ya aap kaise madad karte hain.",
      birthDate: "Account 18 saal ya usse zyada umar ke logon ke liye hai.",
      contact: "Yeh sirf contact ke liye hai. Verify kiye bina isse sign in nahi hoga.",
      private: "Aapki photo, about line, date of birth aur place sirf aapko dikhte hain.",
    },
    left: "{count} baaki",
    verified: "Verified", notVerified: "Sirf contact",
    devices: {
      label: "Signed-in devices", one: "Sirf yeh device", other: "Yeh device aur {count} aur",
      signOut: "Baaki se sign out karein", done: "Baaki devices sign out ho gaye",
    },
    reminders: { label: "Is device ke notifications", off: "Quizzes, notices, events aur aapke daily reminders", on: "Is device par on hai" },
    privacy: "Aapki details ka upyog",
    errors: {
      invalid_name: "Apna naam likhein.", invalid_about: "Ise 160 characters tak rakhein.", invalid_birth_date: "18 saal ya zyada umar ki sahi date chunein.",
      invalid_location: "State aur usi state ki city chunein.", invalid_email: "Sahi email address likhein.", invalid_phone: "Sahi mobile number likhein.",
    },
    photo: {
      heading: "Profile photo", change: "Profile photo badlein", camera: "Photo kheenchein", gallery: "Photo chunein", remove: "Photo hataayein", removed: "Photo hat gayi",
      crop: "Photo ko sahi jagah rakhein",
      cropHint: "Move karne ke liye drag karein. Zoom ke liye pinch ya slider use karein.", area: "Photo ki jagah. Move karne ke liye arrow keys dabayein.", zoom: "Zoom", turn: "Ghumayein", back: "Wapas", use: "Yahi photo lagayein",
      unreadable: "Yeh photo nahi khul saki. JPG ya PNG try karein.",
      colors: { home: "orange", shivir: "green", quizzes: "purple", library: "blue", family: "pink", staff: "teal" },
    },
    upNext: { live: "Abhi live", open: "Abhi khula hai", join: "Judein", play: "Khelein", resume: "Jaari rakhein" },
  },
};
