import type { Locale } from "../_i18n/messages";

// The app language is only for labels. This file decides the language of each question in the chat, and the API is told the result,
// so the answer, a refusal, the study notes, and the voice all follow it. Nothing else in the app or the API guesses a language.

const set = (words: string) => new Set(words.split(" "));

// Only words that are almost never the other language. "main", "me", "to", "do", "use", "is ko" and names such as Samayik say nothing alone.
const hinglishWords = set(`kya kyaa kaise kese kaisa kaisi kyu kyun kyon kyoon kyo kaun kon kaunsa kaunsi kab kahan kaha kitna kitne kitni hai hain hota hoti hote
 ho hona karna karne karni karte karta karti karo kare karein karen karu karun kariye kijiye kiya ki ka ke ko mein mai se ne aur ya nahi nahin nhi mat mujhe mujhko
 mera meri mere hum hame hamein humein hamara hamare hamari tum tumhara aap aapka aapke aapki apna apne apni yeh ye woh wo koi kuch kuchh liye bare baare
 batao bataiye bataye bataiye batayen batayein bataen bata samjhao samjhaiye samjhaye samjhayein samjhana sunao sunaiye boliye bolo arth matlab chahiye chahie sakte sakta sakti
 raha rahe rahi tha thi jab agar lekin magar phir fir sirf bhi jaise kisi kis kise kisne kiska kiski kiske iska iske iski uska uske uski unka inka gaya gayi gaye jata jaata jati jate jaate
 lena dena diya liya wala wale wali abhi roz subah shaam raat accha achha acha jawab jawaab sawal sawaal kehte kahte bolte manate manaate padhna padhte tarah hua hue hui
 kahani katha niyam vidhi gussa mann`.replace(/\s+/g, " "));
const englishWords = set(`what whats which who whom whose why when where how is are was were am be been does did done has have had the a an of in on at by with without from about into and but
 because if then than that this these those there it its i my we our you your he his she her they them their can could should would will shall may might must not no
 some any many much every each during while also`.replace(/\s+/g, " "));
// Hinglish borrows these all the time ("meaning kya hai"), so they count only when nothing else does.
const englishTopics = set(`explain tell describe define give please meaning mean means story stories history difference between benefit benefits rule rules importance
 fast fasting festival festivals prayer prayers food eat eating honey god gods soul life peace anger angry forgive forgiveness truth vows children celebrate follow believe
 teach teaching teachings summary example examples facts main steps short simple more again`.replace(/\s+/g, " "));
const hindiWords = set(`क्या कैसे कैसा कैसी क्यों कौन कब कहाँ कहां कितना कितने कितनी है हैं हो होता होती होते था थे थी का की के को में मे से ने और या पर भी तो नहीं मत यह ये वह वो
 मुझे मैं मेरा मेरे मेरी हम हमें आप आपका अपने तुम करें करे करना करते करता करो बताओ बताइए बताइये बताएं बताएँ बताये समझाओ समझाइए समझाएँ अर्थ मतलब लिए बारे चाहिए`.replace(/\s+/g, " "));

const count = (words: string[], known: Set<string>) => words.filter((word) => known.has(word)).length;

// The language a question is written in. Null when the words do not say, such as "Navkar" or "108".
export function questionLanguage(text: string): Locale | null {
  const words = text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  const devanagari = words.filter((word) => /[\u0900-\u097f]/.test(word));
  const latin = words.filter((word) => /[a-z]/.test(word));
  const [hindi, hinglish, english] = [count(devanagari, hindiWords), count(latin, hinglishWords), count(latin, englishWords)];
  // A quoted prayer does not make an English question Hindi, so small words such as "what" and "है" decide before the number of words.
  if (english > hindi + hinglish) return "en";
  if (devanagari.length && hindi >= hinglish && (hindi || devanagari.length >= latin.length)) return "hi";
  if (hinglish) return "hinglish";
  if (english || count(latin, englishTopics)) return "en";
  return devanagari.length ? "hi" : null;
}

// Letters that belong to none of the app's three languages, with the language they usually mean. A model can answer in it.
const scripts: [RegExp, string][] = [
  [/\p{Script=Gujarati}/gu, "gu"], [/\p{Script=Gurmukhi}/gu, "pa"], [/\p{Script=Bengali}/gu, "bn"], [/\p{Script=Tamil}/gu, "ta"], [/\p{Script=Telugu}/gu, "te"],
  [/\p{Script=Kannada}/gu, "kn"], [/\p{Script=Malayalam}/gu, "ml"], [/\p{Script=Oriya}/gu, "or"], [/\p{Script=Arabic}/gu, "ur"], [/[^\p{Script=Latin}\p{Script=Devanagari}\P{L}]/gu, "und"],
];
export function otherLanguage(text: string): string | null {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  return scripts.find(([script]) => (text.match(script)?.length ?? 0) * 2 > letters)?.[1] ?? null;
}

const names = String.raw`(roman hindi|hindi|english|hinglish|angrezi|angreji)`;
const spelled: Record<string, Locale> = {
  hindi: "hi", "हिंदी": "hi", "हिन्दी": "hi", english: "en", angrezi: "en", angreji: "en", "अंग्रेज़ी": "en", "अंग्रेजी": "en", "इंग्लिश": "en",
  hinglish: "hinglish", "roman hindi": "hinglish", "हिंग्लिश": "hinglish",
};
const nagariNames = "(हिंदी|हिन्दी|अंग्रेज़ी|अंग्रेजी|इंग्लिश|हिंग्लिश)".normalize("NFC");
const please = String.raw`(?:bata\p{L}*|samjha\p{L}*|suna(?:o|iye|ye|yein)|bol(?:o|iye|ein|na)|likh(?:o|iye|ein|na)|jawaa?b|uttar|answer|reply|explain)`;
const nagariPlease = "(?:बता\\S*|समझा\\S*|सुना(?:ओ|इए|इये|एँ|एं)|बोल(?:ो|िए|िये|ें|ना)|लिख(?:ो|िए|िये|ें|ना)|जवाब|उत्तर)".normalize("NFC");
const wishes = [
  new RegExp(String.raw`\b(?:answer|reply|respond|explain|tell|describe|speak|talk|write|say|give|continue|switch|chat)\b[^.?!।]{0,60}?\b(?:in|to)\s+(?:simple |easy |pure |plain |only )?${names}\b`, "u"),
  new RegExp(String.raw`\b(?:can|could|will|please)\s+(?:you\s+)?(?:please\s+)?(?:speak|use|talk)\s+${names}\b`, "u"),
  new RegExp(String.raw`\b${names}\s+(?:mein|me|mai|main)\s+(?:hi\s+)?(?!ky[au])[^.?!।]{0,40}?\b${please}\b`, "u"),
  new RegExp(String.raw`\b${please}\b[^.?!।]{0,40}?\b${names}\s+(?:mein|me|mai|main)\b`, "u"),
  new RegExp(String.raw`^(?:please\s+)?(?:in\s+)?${names}(?:\s+(?:mein|me|mai|main))?(?:\s+please)?[\s.!?]*$`, "u"),
  new RegExp(`${nagariNames}\\s+(?:में|मे)\\s+(?:ही\\s+)?(?!क्या)[^.?!।]{0,40}?${nagariPlease}`, "u"),
  new RegExp(`${nagariPlease}[^.?!।]{0,40}?${nagariNames}\\s+(?:में|मे)`, "u"),
  new RegExp(`^${nagariNames}(?:\\s+(?:में|मे))?[\\s.!?।]*$`, "u"),
];
const unwanted = [
  new RegExp(String.raw`\b(?:not|don'?t|do not|never)\b[^.?!।,]{0,30}?\b(?:in\s+)?${names}\b`, "gu"),
  new RegExp(String.raw`\b${names}\s+(?:mein|me|mai|main)\s+(?:mat|nahi|nahin|nhi)\b`, "gu"),
  new RegExp(`${nagariNames}\\s+(?:में|मे)\\s+(?:मत|नहीं)`, "gu"),
];

// "Answer in English" or "हिंदी में बताइए". A question about a word, such as "What is Samayik called in Hindi?", is not such a wish.
export function wishedLanguage(text: string): Locale | null {
  let words = text.normalize("NFC").toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
  for (const pattern of unwanted) words = words.replace(pattern, " ");
  for (const pattern of wishes) {
    const name = pattern.exec(words)?.[1];
    if (name) return Object.entries(spelled).find(([key]) => key.normalize("NFC") === name)?.[1] ?? null;
  }
  return null;
}

// "wished" stays on for the later questions of the chat, until the person wishes for another language.
export type Chosen = { language: Locale; wished?: boolean };

export function answerLanguage(text: string, { app, before, spoken }: { app: Locale; before?: Chosen; spoken?: boolean }): Chosen {
  const wish = wishedLanguage(text);
  if (wish) return { language: wish, wished: true };
  if (before?.wished) return before;
  if (otherLanguage(text)) return { language: app };
  const usual = before?.language ?? app;
  const found = questionLanguage(text) ?? usual;
  // Speech recognition writes Hindi in Devanagari for everyone. That says nothing about the letters this person reads.
  return { language: spoken && found === "hi" && usual === "hinglish" ? "hinglish" : found };
}
