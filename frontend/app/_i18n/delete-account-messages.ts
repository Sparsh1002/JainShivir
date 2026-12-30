import type { Locale } from "./messages";

const en = {
  open: "Delete my account",
  warning: "Your account will be deleted for good. This cannot be undone.",
  deletedHeading: "What is deleted",
  deleted: [
    "Your profile, photo, email, and phone number",
    "Your quiz answers, scores, and registrations",
    "Your learning days and reminders",
    "Your roles, and your link to your children in this app",
  ],
  keptHeading: "What stays",
  kept: [
    "Children’s records, attendance, and Tap. They belong to the Shivir.",
    "Quizzes, notices, and library items you added, without your name",
    "The record of staff changes, without your name",
    "Backups, and files that staff have already downloaded",
  ],
  confirm: "I understand that this cannot be undone",
  remove: "Delete my account", keep: "Keep my account", working: "Please wait...",
  codeNeeded: "To make sure it is you, enter the new code sent to:",
  code: "Six-digit code", resend: "Send a new code", wait: "You can ask for a new code in",
  wrongCode: "That code is wrong or has expired.",
  lastAdmin: "You are the only super admin. Ask the person who runs the server to add another one first.",
  unavailable: "Your account was not deleted. Please try again.",
};

type DeleteAccountMessages = typeof en;

export const deleteAccountMessages: Record<Locale, DeleteAccountMessages> = {
  en,
  hi: {
    open: "मेरा खाता मिटाएँ",
    warning: "आपका खाता हमेशा के लिए मिट जाएगा। इसे वापस नहीं लाया जा सकता।",
    deletedHeading: "क्या मिट जाएगा",
    deleted: [
      "आपकी प्रोफ़ाइल, फ़ोटो, ईमेल और फ़ोन नंबर",
      "आपके प्रश्नोत्तरी के उत्तर, अंक और पंजीकरण",
      "आपके सीखने के दिन और रिमाइंडर",
      "आपकी ज़िम्मेदारियाँ, और इस ऐप में बच्चों से आपका जुड़ाव",
    ],
    keptHeading: "क्या रहेगा",
    kept: [
      "बच्चों के रिकॉर्ड, उपस्थिति और तप। ये शिविर के हैं।",
      "आपकी जोड़ी हुई प्रश्नोत्तरी, सूचनाएँ और पुस्तकालय की सामग्री, आपके नाम के बिना",
      "कार्यकर्ताओं के बदलावों का रिकॉर्ड, आपके नाम के बिना",
      "बैकअप, और वे फ़ाइलें जो कार्यकर्ता पहले ही डाउनलोड कर चुके हैं",
    ],
    confirm: "मैं समझता/समझती हूँ कि इसे वापस नहीं लाया जा सकता",
    remove: "मेरा खाता मिटाएँ", keep: "खाता रहने दें", working: "कृपया रुकें...",
    codeNeeded: "यह आप ही हैं, यह पक्का करने के लिए नया कोड डालें। कोड यहाँ भेजा गया है:",
    code: "छह अंकों का कोड", resend: "नया कोड भेजें", wait: "नया कोड इतने समय बाद माँग सकते हैं:",
    wrongCode: "यह कोड गलत है या इसका समय खत्म हो गया है।",
    lastAdmin: "आप अकेले मुख्य व्यवस्थापक हैं। पहले सर्वर सँभालने वाले व्यक्ति से एक और मुख्य व्यवस्थापक जोड़ने को कहें।",
    unavailable: "आपका खाता नहीं मिटा। फिर कोशिश करें।",
  },
  hinglish: {
    open: "Mera account delete karein",
    warning: "Aapka account hamesha ke liye delete ho jayega. Ise wapas nahi laya ja sakta.",
    deletedHeading: "Kya delete hoga",
    deleted: [
      "Aapki profile, photo, email aur phone number",
      "Aapke quiz ke jawab, score aur registration",
      "Aapke seekhne ke din aur reminders",
      "Aapke roles, aur is app mein bachchon se aapka link",
    ],
    keptHeading: "Kya rahega",
    kept: [
      "Bachchon ke records, attendance aur Tap. Yeh Shivir ke hain.",
      "Aapke jode hue quizzes, notices aur library items, aapke naam ke bina",
      "Staff ke changes ka record, aapke naam ke bina",
      "Backups, aur woh files jo staff pehle hi download kar chuke hain",
    ],
    confirm: "Main samajhta/samajhti hoon ki ise wapas nahi laya ja sakta",
    remove: "Mera account delete karein", keep: "Account rehne dein", working: "Please rukiye...",
    codeNeeded: "Yeh aap hi hain, yeh pakka karne ke liye naya code daalein. Code yahan bheja gaya hai:",
    code: "Chhe ankon ka code", resend: "Naya code bhejein", wait: "Naya code itni der baad maang sakte hain:",
    wrongCode: "Yeh code galat hai ya expire ho gaya hai.",
    lastAdmin: "Aap akele super admin hain. Pehle server sambhalne wale vyakti se ek aur super admin jodne ko kahein.",
    unavailable: "Aapka account delete nahi hua. Dobara try karein.",
  },
};
