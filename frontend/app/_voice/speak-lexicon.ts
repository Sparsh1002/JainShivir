/**
 * Light pronunciation prep for Mithi (Hindi-trained TTS).
 * English: Latin Jain/Hindi terms → syllable spellings for clearer Indic-English reading.
 * Hindi / Hinglish: Latin forms → Devanagari for Hindi G2P.
 */

export type SpeakLexeme = {
  /** How English-mode TTS should pronounce the term (ASCII syllables). */
  en: string;
  /** Devanagari form for Hindi / Hinglish TTS. */
  hi: string;
};

/** Longest keys first so multi-word phrases win over single words. */
const RAW: Record<string, SpeakLexeme> = {
  "michchhami dukkadam": { en: "mich-chaa-mi duk-ka-dam", hi: "मिच्छामि दुक्कडम्" },
  "michchhami dukaddam": { en: "mich-chaa-mi duk-ka-dam", hi: "मिच्छामि दुक्कडम्" },
  "jai jinendra": { en: "jai ji-nen-dra", hi: "जय जिनेन्द्र" },
  "jaya jinendra": { en: "jai ji-nen-dra", hi: "जय जिनेन्द्र" },
  "namo arihantanam": { en: "na-mo a-ri-han-taa-nam", hi: "णमो अरिहंताणं" },
  "namo siddhanam": { en: "na-mo sid-dhaa-nam", hi: "णमो सिद्धाणं" },
  "namo ayariyanam": { en: "na-mo aa-ya-ri-yaa-nam", hi: "णमो आयरियाणं" },
  "namo uvajjhayanam": { en: "na-mo u-vaj-jhaa-yaa-nam", hi: "णमो उवज्झायाणं" },
  "namo loe savva sahunam": { en: "na-mo lo-e sav-va saa-hoo-nam", hi: "णमो लोए सव्व साहूणं" },
  "pancha namaskara": { en: "pan-cha na-mas-kaa-ra", hi: "पंच नमस्कार" },
  "navkar mantra": { en: "nav-kaar man-tra", hi: "नवकार मंत्र" },
  "dashvaikalik": { en: "dash-vai-kaa-lik", hi: "दशवैकालिक" },
  "dasavaikalik": { en: "dash-vai-kaa-lik", hi: "दशवैकालिक" },
  "pratikraman": { en: "pra-ti-kra-man", hi: "प्रतिक्रमण" },
  "pratikramana": { en: "pra-ti-kra-man", hi: "प्रतिक्रमण" },
  "brahmacharya": { en: "brah-ma-char-ya", hi: "ब्रह्मचर्य" },
  "aparigraha": { en: "a-pa-ri-gra-ha", hi: "अपरिग्रह" },
  "swadhyay": { en: "swaa-dhyaay", hi: "स्वाध्याय" },
  "svadhyaya": { en: "swaa-dhyaay", hi: "स्वाध्याय" },
  "chauvihar": { en: "chau-vi-haar", hi: "चौविहार" },
  "chovihar": { en: "chau-vi-haar", hi: "चौविहार" },
  "navkarsi": { en: "nav-kaar-see", hi: "नवकारसी" },
  "navkarshi": { en: "nav-kaar-see", hi: "नवकारसी" },
  "pachkhan": { en: "pach-ckhaan", hi: "पच्चक्खाण" },
  "pachakhan": { en: "pach-ckhaan", hi: "पच्चक्खाण" },
  "paccakkhana": { en: "pach-ckhaan", hi: "पच्चक्खाण" },
  "purimaddh": { en: "pu-ri-maddh", hi: "पुरिमड्ढ" },
  "sadh porsi": { en: "saadh por-see", hi: "साढ़ पोरसी" },
  "sadh-porsi": { en: "saadh por-see", hi: "साढ़ पोरसी" },
  "tapasya": { en: "ta-pas-yaa", hi: "तपस्या" },
  "sadhana": { en: "saa-dha-naa", hi: "साधना" },
  "samayik": { en: "sa-maa-yik", hi: "सामायिक" },
  "samayika": { en: "sa-maa-yik", hi: "सामायिक" },
  "ayambil": { en: "aa-yam-bil", hi: "आयंबिल" },
  "ekasana": { en: "e-kaa-san", hi: "एकासन" },
  "ekasan": { en: "e-kaa-san", hi: "एकासन" },
  "upavas": { en: "u-pa-vaas", hi: "उपवास" },
  "upvaas": { en: "u-pa-vaas", hi: "उपवास" },
  "upvas": { en: "u-pa-vaas", hi: "उपवास" },
  "navkar": { en: "nav-kaar", hi: "नवकार" },
  "namaskar": { en: "na-mas-kaar", hi: "नमस्कार" },
  "arihant": { en: "a-ri-hant", hi: "अरिहंत" },
  "arihanta": { en: "a-ri-han-ta", hi: "अरिहंत" },
  "siddha": { en: "sid-dha", hi: "सिद्ध" },
  "acharya": { en: "aa-chaar-ya", hi: "आचार्य" },
  "upadhyaya": { en: "u-paa-dhyaay", hi: "उपाध्याय" },
  "sadhu": { en: "saa-dhoo", hi: "साधु" },
  "sadhvi": { en: "saadh-vee", hi: "साध्वी" },
  "ahimsa": { en: "a-him-saa", hi: "अहिंसा" },
  "asteya": { en: "a-ste-ya", hi: "अस्तेय" },
  "satya": { en: "sat-ya", hi: "सत्य" },
  "karma": { en: "kar-ma", hi: "कर्म" },
  "moksha": { en: "mok-sha", hi: "मोक्ष" },
  "nirvana": { en: "nir-vaa-na", hi: "निर्वाण" },
  "tirthankar": { en: "teer-thank-ar", hi: "तीर्थंकर" },
  "tirthankara": { en: "teer-thank-ar", hi: "तीर्थंकर" },
  "mahavir": { en: "ma-haa-veer", hi: "महावीर" },
  "mahavira": { en: "ma-haa-veer", hi: "महावीर" },
  "jinalaya": { en: "ji-naa-la-ya", hi: "जिनालय" },
  "jinalya": { en: "ji-naa-lya", hi: "जिनालय" },
  "shivir": { en: "shi-vir", hi: "शिविर" },
  "gatha": { en: "gaa-thaa", hi: "गाथा" },
  "jaap": { en: "jaap", hi: "जाप" },
  "mala": { en: "maa-laa", hi: "माला" },
  "niyam": { en: "ni-yam", hi: "नियम" },
  "porsi": { en: "por-see", hi: "पोरसी" },
  "avaddh": { en: "a-vaddh", hi: "अवड्ढ" },
  "dharma": { en: "dhar-ma", hi: "धर्म" },
  "jain": { en: "jain", hi: "जैन" },
};

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ORDERED = Object.entries(RAW).sort((a, b) => b[0].length - a[0].length);

export type SpeakLexiconMode = "auto" | "en" | "hi";

const ENGLISH_HINT = /\b(the|and|what|is|are|please|about|with|for|this|that|how|why|when|where|who|can|will|should|have|has|was|were|not|your|our|from|into|today|daily|life|explain|practice|because|which|their|there|these|those|would|could|does|did|been|being|also|only|very|more|most|some|any|each|every|before|after|under|over|again|here|now|just|like|make|made|know|think|want|need|read|write|learn|teach|hello|thanks|thank|please)\b/i;
const ROMAN_HINDI_HINT = /\b(hai|hain|kya|kyun|kyon|aur|mein|me[in]?|kaa?|kii?|ko|se|nahin?|bahut|aap|hum|tum|yeh|woh|ji|samajh|bata(?:ye|o)|karo|kariye|chahiye|liye|wali|wala|mat|accha|achha|theek|shukriya|namaste|pranam)\b/i;

/**
 * Pick Mithi G2P + lexicon path from UI locale and the actual text script.
 * Devanagari → Hindi. Clear English Latin → English. Roman Hindi Latin → Hindi
 * (Devanagari lexicon). Hinglish UI defaults to English until script says otherwise.
 */
export function resolveSpeakLang(locale: string, text = ""): "en" | "hi" {
  const sample = text.slice(0, 600);
  const indic = (sample.match(/[\u0900-\u097F]/g) || []).length;
  const latin = (sample.match(/[A-Za-z]/g) || []).length;
  const tag = locale.toLowerCase();
  const hinglishUi = tag.startsWith("hinglish") || tag === "hi-latn";
  if (indic >= 3 && indic >= latin * 0.6) return "hi";
  if (latin >= 6 && latin > indic * 1.2) {
    const english = ENGLISH_HINT.test(sample);
    const romanHi = ROMAN_HINDI_HINT.test(sample);
    if (english && !romanHi) return "en";
    // Roman Hindi under Hindi UI → Devanagari lexicon; Hinglish UI stays on English G2P.
    if (romanHi && !english && !hinglishUi) return "hi";
    if (english || hinglishUi) return "en";
    if (romanHi) return "hi";
  }
  if (tag.startsWith("en")) return "en";
  // Hinglish UI is mostly Roman — English path + syllable lexicon for Jain terms.
  if (hinglishUi) return "en";
  return "hi";
}

/** Apply lexicon for the TTS language path. Pure and cheap; safe on every Speak. */
export function prepareSpeakText(text: string, locale: string, mode: SpeakLexiconMode = "auto"): string {
  if (!text) return text;
  const path: "en" | "hi" = mode === "en" || mode === "hi"
    ? mode
    : resolveSpeakLang(locale, text);
  let out = text;
  for (const [key, entry] of ORDERED) {
    const re = new RegExp(`\\b${escapeRe(key)}\\b`, "gi");
    out = out.replace(re, entry[path]);
  }
  return out;
}

/** Test helper: how many lexicon hits a string would get. */
export function speakLexiconHits(text: string) {
  let hits = 0;
  for (const [key] of ORDERED) {
    const re = new RegExp(`\\b${escapeRe(key)}\\b`, "gi");
    const m = text.match(re);
    if (m) hits += m.length;
  }
  return hits;
}
