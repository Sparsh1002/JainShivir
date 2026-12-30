import type { Library } from "../modules/library.js";
import { topicsIn } from "./memory.js";
import { notes, sources, type Locale } from "./notes.js";

// Everything the chat may show as a reference: a verse of the app, a textbook behind the notes, or a book or video from the library.
type LibraryReference = { kind: "book" | "video"; id: string; title: string };
export type Reference = { kind: "verse"; title: string } | { kind: "link"; title: string; url: string } | LibraryReference;
export type Length = "short" | "detailed";
export const lengths: Length[] = ["short", "detailed"];

// The verses the app itself shows (frontend _i18n/gathas.ts), with the topics each one belongs to. A test compares both lists.
const works = {
  dashvaikalik: { en: "Dashvaikalik Sutra", hi: "दशवैकालिक सूत्र" },
  uttaradhyayan: { en: "Uttaradhyayan Sutra", hi: "उत्तराध्ययन सूत्र" },
};
export const verses: { work: keyof typeof works; chapter: number; verse: number; topics: string[] }[] = [
  { work: "dashvaikalik", chapter: 1, verse: 1, topics: ["ahimsa"] },
  { work: "dashvaikalik", chapter: 8, verse: 38, topics: ["kashayjay"] },
  { work: "uttaradhyayan", chapter: 9, verse: 34, topics: [] },
  { work: "dashvaikalik", chapter: 6, verse: 10, topics: ["senses", "jayana"] },
  { work: "uttaradhyayan", chapter: 20, verse: 37, topics: ["karma"] },
  { work: "uttaradhyayan", chapter: 10, verse: 1, topics: [] },
  { work: "dashvaikalik", chapter: 8, verse: 37, topics: [] },
  { work: "uttaradhyayan", chapter: 10, verse: 2, topics: [] },
];
export const verseTitle = ({ work, chapter, verse }: typeof verses[number], locale: Locale) => locale === "hi"
  ? `${works[work].hi}, अध्ययन ${chapter}, गाथा ${verse}` : `${works[work].en}, chapter ${chapter}, verse ${verse}`;

export const found: Record<Locale, string> = { en: "Here is what I have on this.", hi: "इस बारे में मेरे पास यह है।", hinglish: "Is baare mein mere paas yeh hai." };
export const noVideo: Record<Locale, string> = {
  en: "There is no video about this in the library yet.", hi: "इस विषय पर पुस्तकालय में अभी कोई वीडियो नहीं है।", hinglish: "Is topic par library mein abhi koi video nahi hai.",
};
// Say this with inWordsOf (who.ts).
export const notFound: Record<Locale, string> = {
  en: "I have no checked reference for this, so I will not guess a book, verse, or link.",
  hi: "इसका कोई जाँचा हुआ संदर्भ मेरे पास नहीं है, इसलिए मैं किसी पुस्तक, गाथा या लिंक का नाम अंदाज़े से नहीं {बताऊँगा|बताऊँगी}।",
  hinglish: "Iska koi jaancha hua reference mere paas nahi hai, isliye main kisi book, gatha ya link ka naam andaaze se nahi {bataunga|bataungi}.",
};

// The ways people ask where something is written. Other languages are noticed by the AI, which adds a mark of its own.
const videoWords = /\b(?:videos?|you\s?tube)\b|वीडियो|विडियो|यूट्यूब|યુટ્યુબ|વીડિયો|વિડિયો/gi;
// "Which book is this from?" asks for the source, so it is not a wish for something to read.
const whichBook = /\b(?:which|what|kis|kin|kaun\s?s[aie]|kon\s?s[aie])\s+\S+|(?:किस|किन|कौन[ -]?स[ाीे]|કયા|કઈ|કયું)\s+\S+/gi;
const bookWords = /\b(?:books?|pdfs?|kitaa?b(?:ein)?|pustak(?:ein)?|granth)\b|किताब|पुस्तक|ग्रंथ|पीडीएफ|પુસ્તક/i;
const asks = [
  videoWords,
  /\bpdfs?\b|पीडीएफ/gi,
  /\b(?:references?|refrences?|citations?|cite|urls?|sandarbh|srot|strot|hawala|havala)\b/gi,
  /\bsources?\b(?!\s+of\s+(?!this\b|that\b|it\b|your\b|the\s+(?:answer|quote|verse|line)))/gi,
  /\blinks?\b(?!\s+(?:between|with|of)\b)/gi,
  /\b(?:which|what|name\s+of\s+the|name\s+the)\s+(?:books?|scriptures?|texts?|agams?|sutras?|shastras?|granths?|verses?)\b/gi,
  /\bwhere\s+(?:is|was|does|did|do)\s+(?:it|this|that)\s+(?:written|said|mentioned|come|from)\b/gi,
  /\b(?:books?|kitaa?b(?:ein)?|pustak(?:ein)?|granth)\s+(?:on|about|for|to\s+read|batao|bataiye|batayein|do|dijiye|dein|suggest|ka\s+naam|chahiye)\b/gi,
  /\b(?:suggest|recommend|give|show|send|share|name)\s+(?:me\s+)?(?:an?\s+|some\s+|the\s+)?books?\b/gi,
  /\b(?:kis|kin|kaun\s?s[aie]|kon\s?s[aie])\s+(?:kitaa?b|pustak|granth|shaa?stra|aa?gam|sutra|book|scripture)\b/gi,
  /\b(?:kahan?|kidhar)\s+(?:par\s+)?(?:likh[aie]|kaha\s+gaya|se\s+(?:hai|liya))\b/gi,
  /\bpramaa?n\s+(?:do|dijiye|dein|batao|bataiye|chahiye)\b/gi,
  /संदर्भ|सन्दर्भ|स्रोत|स्त्रोत|हवाला|लिंक|रेफ़?रेंस|सोर्स/g,
  /(?:किस|किन|कौन[ -]?स[ाीे]|कोणत्या)\s+(?:किताब|पुस्तक|ग्रंथ|ग्रन्थ|शास्त्र|आगम|सूत्र)\S*/g,
  /(?:कहाँ|कहां|कुठे)\s+(?:पर\s+)?(?:लिख|लिहि|कहा गया|से (?:है|लि))\S*/g,
  /(?:किताब|पुस्तक|ग्रंथ)(?:ें|ों)?\s+(?:बता|सुझा|दीजिए|दें|दो|का नाम|चाहिए)\S*/g,
  /प्रमाण\s+(?:दें|दो|दीजिए|बता|चाहिए)\S*/g,
  /સંદર્ભ|સ્રોત|સ્ત્રોત|લિંક|(?:કયા|કઈ|કયું)\s+(?:પુસ્તક|ગ્રંથ|શાસ્ત્ર|આગમ)\S*|ક્યાં\s+લખ\S*/g,
];
const without = (question: string) => asks.reduce((text, ask) => text.replace(ask, " "), question);

export const wantsReference = (question: string) => without(question) !== question;
// What is left to look up once the request itself is taken away, so "which scripture" does not find the note about scriptures.
export const subjectOf = (question: string) => without(question).trim();

const small = new Set((
  "this that it the a an of for is are was were in on from your you answer reply please pls give me show tell us can could do does any some with provide share need want i send written said mentioned come came and or get find watch see there about related topic also what which where who line quote verse book text "
  + "iska iski iske is isse yeh ye yah woh wo us uska uski mujhe mujhko kya hai hain ho ka ki ke ko se mein me mai do dijiye dijie dein den de dikhao dikhaiye dikhayein bhejo bhejiye par batao bataiye batayein bata likha likhi likhe hua hui koi bhi aur chahiye jawab jawaab uttar wali baat aap sakte karo karein aayi aaya kahi gayi pustak kitab granth ji "
  + "यह ये वह इस इसका इसकी इसके उसका उसकी मुझे क्या है हैं हो का की के को से में पर दो दें दीजिए दिखाओ दिखाइए दिखाएँ भेजो भेजिए बताओ बताइए बताएँ बताएं लिखा लिखी लिखे हुआ हुई कोई भी और चाहिए उत्तर जवाब बात आप सकते करें आई आया कही गई कृपया पुस्तक किताब ग्रंथ जी "
  + "આ આનો આની શું છે મને આપો કૃપા કરીને જવાબ"
).split(" "));
// "Which book is this from?" needs no new answer, only the reference of the last one.
export const onlyAsksReference = (question: string) => wantsReference(question)
  && (subjectOf(question).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).every((word) => small.has(word));

const simple = (text: string) => text.toLowerCase().normalize("NFC");

// Only what the person may open in the library, and only when its own title or description names the topic. Best match first.
// When no topic is known or matches, the words of the question decide, as in "the Chandanbala video".
export async function shelfFor(library: Pick<Library, "list">, accountId: string, topics: string[], question = ""): Promise<LibraryReference[]> {
  const topicWords = notes.filter(({ id }) => topics.includes(id)).flatMap(({ title, keywords }) => [...Object.values(title), ...keywords]).map(simple).filter((word) => word.length > 3);
  const ownWords = (simple(subjectOf(question)).match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((word) => word.length > 3 && !small.has(word));
  if (!topicWords.length && !ownWords.length) return [];
  try {
    const { documents } = await library.list(accountId);
    const matching = (words: string[]) => documents.filter(({ published }) => published).map(({ id, kind, title, description }) => {
      const [name, about] = [simple(title), simple(description)];
      return { id, title, kind: kind === "pdf" ? "book" as const : "video" as const, score: words.reduce((sum, word) => sum + (name.includes(word) ? 2 : 0) + (about.includes(word) ? 1 : 0), 0) };
    }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).map(({ kind, id, title }) => ({ kind, id, title }));
    const onTopic = matching(topicWords);
    return onTopic.length ? onTopic : matching(ownWords);
  } catch {
    // The answer is still right without the library.
    return [];
  }
}

export function sourcesFor(topics: string[], locale: Locale): Reference[] {
  const verse = verses.find((item) => item.topics.some((topic) => topics.includes(topic)));
  const books = [...new Set(topics.flatMap((topic) => notes.find(({ id }) => id === topic)?.source ?? []))].slice(0, 2);
  return [...(verse ? [{ kind: "verse" as const, title: verseTitle(verse, locale) }] : []), ...books.map((key) => ({ kind: "link" as const, ...sources[key] }))];
}

const most = 3;
// What was asked for comes first. A request for only a video gets only videos, and "noVideo" says that there is none.
export function chooseReferences(question: string, shelf: LibraryReference[], general: Reference[]) {
  const video = question.search(videoWords) >= 0;
  const videos = shelf.filter(({ kind }) => kind === "video");
  const books = shelf.filter(({ kind }) => kind === "book");
  const missing = video && !videos.length;
  const book = bookWords.test(question.replace(whichBook, " "));
  if (video && !wantsReference(question.replace(videoWords, " ").replace(/\blinks?\b|लिंक/gi, " "))) return { references: videos.slice(0, most), noVideo: missing };
  const first = [...(video ? videos.slice(0, 1) : []), ...(book ? books.slice(0, 2) : [])];
  return { references: [...new Set([...first, ...general, ...shelf])].slice(0, most), noVideo: missing };
}

export const lastTopics = (answers: string[]) => [...answers].reverse().map(topicsIn).find((topics) => topics.length) ?? [];

const link = /\[([^\][\n]{1,200})\]\s*\([^)\s]*\)|<?(?:https?:\/\/|www\.)[^\s<>]*[^\s<>.,;:!?।)\]"'”’]>?|\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|in|info|io|co|edu|gov|html?|pdf)\b(?:\/[^\s<>)\]]*[^\s<>.,;:!?।)\]"'”’])?/giu;
const part = "(?:chapters?|adhyayan|adhyay|adhyaya|verses?|gaa?tha|shlok(?:a|as)?|sutras?|अध्ययन|अध्याय|गाथा|श्लोक|सूत्र)";
const known = "(?:utt?aradh?yaya?n|da[sś]h?a?vaikalik|dashave[iy]aliya|tattva?rth|acharang|kalpa|उत्तराध्ययन|दशवैकालिक|तत्त्वार्थ|आचारांग)[\\p{L}\\p{M}]*";
const number = "[0-9०-९]{1,4}";
const place = new RegExp(`(,\\s*)?(?<![\\p{L}\\p{M}])(${part}|${known})(\\s*(?:no\\.?|number|संख्या|क्रमांक)?[\\s:#(]*)(${number}(?:\\s*[.:–-]\\s*${number})*)((?:\\s*,?\\s*(?:and\\s+)?${part}\\s*(?:no\\.?|number|संख्या)?\\s*${number}(?:\\s*[.:–-]\\s*${number})*)*)`, "giu");
const digits = (text: string) => [...text.matchAll(/[0-9०-९]+/g)].map(([value]) => Number(value.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966))));
const stems = { dashvaikalik: /da[sś]h?a?vaikalik|दशवैकालिक/i, uttaradhyayan: /utt?aradh?yaya?n|उत्तराध्ययन/i };

const sentenceEnd = /[.!?।॥](?:["'”’)*]|\s*\[\[[a-z-]+\]\])*\s+(?=[^\s[])|\n+/gu;
function endsOf(text: string) {
  // "no. 12" and "1. First" are not the end of a sentence.
  return [...text.matchAll(sentenceEnd)].map(({ index, 0: { length } }) => index + length)
    .filter((end) => !/(?:^|[\s(])(?:no|vol|ch|v|dr|st|\d{1,2})\.\s+$/i.test(text.slice(0, end)));
}

// Takes out every web address, and every chapter or verse number that is not one of the app's own verses.
// Real addresses are shown by the app, from its own list.
export function checked(text: string) {
  const ends = [0, ...endsOf(text), text.length];
  return ends.slice(1).map((end, index) => checkedSentence(text.slice(ends[index], end))).join("");
}

function checkedSentence(sentence: string) {
  let bare = false;
  const text = sentence.replace(link, (whole, words?: string) => {
    // A missing space, as in "Be calm.In anger", is not an address.
    if (words === undefined && /^[\w-]+\.[A-Z][a-z]+$/.test(whole)) return whole;
    bare ||= words === undefined;
    return words ?? "";
  });
  // Without its address, "Read more at ..." says nothing, so the whole sentence goes. Its marks and the end of the line stay.
  if (bare) return (sentence.match(/\[\[[a-z-]+\]\]/g) ?? []).join(" ") + (/^\s*[-*•] /.test(sentence) ? "" : /\n+$/.exec(sentence)?.[0] ?? "");
  return text.replace(place, (whole, comma: string | undefined, name: string, _gap, _first, _rest, at: number) => {
    const [chapter, verse, ...more] = digits(whole);
    const before = `${text.slice(Math.max(0, at - 60), at)} ${name}`;
    if (!more.length && verses.some((item) => item.chapter === chapter && item.verse === verse && stems[item.work].test(before))) return whole;
    // "Kalpa Sutra, verse 12" loses the whole ending. "In verse 12" becomes "In a verse".
    if (comma) return "";
    return /^(?:chapter|verse)$/i.test(name) ? `a ${name.toLowerCase()}` : name;
  }).replace(/\(\s*\)|\[\s*\]/g, "").replace(/[ \t]+([.,;:!?।)])/g, "$1").replace(/(\S)[ \t]{2,}/g, "$1 ");
}

// An address or a verse number can arrive in pieces, so text is let through one finished sentence at a time.
export function createChecker() {
  let held = "";
  const ask = /\s*\[\[sources\]\]/g;
  let asked = false;
  const pass = (text: string) => {
    const clean = text.replace(ask, () => { asked = true; return ""; });
    return checked(clean);
  };
  return {
    push(text: string) {
      held += text;
      let end = endsOf(held).at(-1) ?? 0;
      if (!end && held.length > 600) end = held.lastIndexOf(" ") + 1;
      const ready = held.slice(0, end);
      held = held.slice(end);
      return ready && pass(ready);
    },
    end() {
      const ready = held;
      held = "";
      return ready && pass(ready);
    },
    // True when the AI noticed a request for a source in a language the list above does not know.
    asked: () => asked,
  };
}
