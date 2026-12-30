import type { Locale } from "./messages";

const en = {
  open: "Download for Excel", from: "From", to: "To", download: "Download attendance and Tap",
  hint: "One line for each child and day, up to 31 days at a time. Only saved marks are in the file. It has children’s names, so share it only with people who need it.",
  saved: "The file is downloaded.", file: "Attendance and Tap",
  problems: {
    range: "Choose a start and end date, with at most 31 days between them.", none: "No attendance or Tap is saved for these dates.",
    access: "You can no longer see this Shivir’s roster.", often: "That was a lot of downloads. Wait a minute, then try again.", failed: "The file could not be downloaded. Check your internet and try again.",
  },
};

export const rosterExportMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    open: "Excel के लिए डाउनलोड करें", from: "कब से", to: "कब तक", download: "उपस्थिति और तप डाउनलोड करें",
    hint: "हर बच्चे और दिन की एक पंक्ति, एक बार में 31 दिन तक। फ़ाइल में केवल सहेजी हुई जानकारी होती है। इसमें बच्चों के नाम हैं, इसलिए केवल ज़रूरी लोगों को दें।",
    saved: "फ़ाइल डाउनलोड हो गई।", file: "उपस्थिति और तप",
    problems: {
      range: "शुरू और आखिरी तारीख चुनें। बीच में 31 दिन से ज़्यादा न हों।", none: "इन तारीखों की कोई उपस्थिति या तप सहेजा नहीं गया है।",
      access: "अब आप इस शिविर की सूची नहीं देख सकते।", often: "बहुत बार डाउनलोड हुआ। एक मिनट रुककर फिर कोशिश करें।", failed: "फ़ाइल डाउनलोड नहीं हो पाई। इंटरनेट जाँचकर फिर कोशिश करें।",
    },
  },
  hinglish: {
    open: "Excel ke liye download karein", from: "Kab se", to: "Kab tak", download: "Attendance aur Tap download karein",
    hint: "Har bachche aur din ki ek line, ek baar mein 31 din tak. File mein sirf save ki hui entries hoti hain. Ismein bachchon ke naam hain, isliye sirf zaroori logon ko dein.",
    saved: "File download ho gayi.", file: "Attendance aur Tap",
    problems: {
      range: "Shuru aur aakhri tareekh chunein. Beech mein 31 din se zyada na hon.", none: "In tareekhon ki koi attendance ya Tap save nahi hai.",
      access: "Ab aap is Shivir ki list nahi dekh sakte.", often: "Bahut baar download hua. Ek minute rukkar dobara try karein.", failed: "File download nahi ho saki. Internet check karke dobara try karein.",
    },
  },
};
