import assert from "node:assert/strict";
import { test } from "node:test";
import { answerLanguage, otherLanguage, questionLanguage, wishedLanguage } from "../app/_components/question-language.ts";

test("a question's own words decide its language", () => {
  const table = {
    en: [
      "What is samayik?", "How do I do pratikraman?", "what is samayik", "how to do samayik at home", "why do jains celebrate diwali", "Who was Mahavir Swami", "tell me about karma",
      "Do I have to fast during Paryushan?", "Is karma the same as fate?", "Explain Anekantavada", "Diwali story", "fasting rules", "meaning of Navkar", "What is the main vow?",
      "what is the difference between samayik and pratikraman", "Can you tell me how a shravak follows the 12 vrat", "What's kshamapana?", "how many tirthankars are there",
      "What is the meaning of namo arihantanam namo siddhanam", "What is नमो अरिहंताणं नमो सिद्धाणं?", "What does सामायिक mean?", "What is Samayik called in Hindi?",
    ],
    hi: [
      "सामायिक क्या है?", "सामायिक कैसे करें", "नवकार मंत्र का अर्थ क्या है", "क्षमा", "नवकार", "जैन दीपावली क्यों मनाते हैं", "Samayik क्या है?", "मुझे samayik और pratikraman का difference समझाओ",
      "paryushan में क्या करते हैं", "Please बताइए सामायिक कैसे करें",
    ],
    hinglish: [
      "samayik kaise karte hain", "Samayik kya hai?", "samayik kya h", "navkar mantra ka arth kya hai", "gussa kaise control karu", "mahavir swami kon the", "samayik me kitni der baithna hai",
      "navkar ka meaning kya hai", "samayik explain karo", "please samayik explain kijiye", "fasting ke rules aur benefits batao", "jain diwali kyu manate h", "is mantra ka arth", "to kya roz karna hai",
      "Meditation aur सामायिक mein kya difference hai", "सामायिक kya hai", "Navkar arth", "kya main raat ko kha sakta hoon", "paryushan me hum kya karte hai aur kyun",
    ],
    none: ["Navkar", "Mahavir Swami", "Samayik", "108", "24?", "", "Jai Jinendra", "Paryushan", "ok", "🙏"],
  };
  for (const [language, questions] of Object.entries(table)) {
    for (const question of questions) assert.equal(questionLanguage(question), language === "none" ? null : language, question);
  }
});

test("a wish for a language is understood, and a question about a word is not a wish", () => {
  const table = {
    en: ["answer in English", "Please explain this in simple English", "samayik kya hai english mein batao", "angrezi me samjhaiye", "अंग्रेज़ी में बताइए", "English please", "can you speak English?", "हिंदी में मत बताओ, इंग्लिश में बताओ",
      "don't answer in Hindi, answer in English"],
    hi: ["हिंदी में बताइए", "सामायिक क्या है, हिन्दी में समझाइए", "What is samayik? Answer in Hindi", "tell me about karma in hindi", "hindi mein batao", "हिंदी", "reply in hindi not english", "jawab hindi me do", "बताइए हिंदी में"],
    hinglish: ["answer in Hinglish", "hinglish mein batao", "हिंग्लिश में बताइए", "please reply in roman hindi"],
    none: ["What is Samayik called in Hindi?", "samayik ko english mein kya kehte hain", "सामायिक को हिंदी में क्या कहते हैं", "Did Mahavir Swami speak Hindi?", "What is samayik?", "don't answer in Hindi", "Is the Agam written in Hindi?"],
  };
  for (const [language, questions] of Object.entries(table)) {
    for (const question of questions) assert.equal(wishedLanguage(question), language === "none" ? null : language, question);
  }
});

test("one chat can change language from question to question", () => {
  const talk = (app, questions) => {
    let before;
    return questions.map((question) => {
      before = answerLanguage(question, { app, before });
      return before.language;
    });
  };
  assert.deepEqual(talk("hi", ["What is samayik?", "Navkar", "और प्रतिक्रमण क्या है?", "Navkar", "samayik kaise karte hain", "108"]), ["en", "en", "hi", "hi", "hinglish", "hinglish"]);
  for (const app of ["en", "hi", "hinglish"]) assert.deepEqual(talk(app, ["Navkar", "108"]), [app, app], "nothing to go by, so the app language");
  assert.deepEqual(talk("hi", ["samayik kya hai", "answer in English", "प्रतिक्रमण क्या है?", "karma kya hai", "हिंदी में बताइए", "What is karma?"]), ["hinglish", "en", "en", "en", "hi", "hi"], "a wish holds until the next one");
});

test("spoken Hindi keeps the letters the person reads, and other languages are recognised by their letters", () => {
  const spoken = (app, before) => answerLanguage("सामायिक कैसे करें", { app, before, spoken: true }).language;
  assert.deepEqual([spoken("en"), spoken("hi"), spoken("hinglish"), spoken("hinglish", { language: "hi" }), spoken("en", { language: "hinglish" })], ["hi", "hi", "hinglish", "hi", "hinglish"]);
  assert.equal(answerLanguage("what is samayik", { app: "hinglish", spoken: true }).language, "en");
  assert.deepEqual(["સામાયિક શું છે?", "ਕਰਮ ਕੀ ਹੈ", "சாமாயிகம் என்றால் என்ன", "什么是业", "What is the meaning of સામાયિક", "सामायिक क्या है", "What is karma?", "108"].map(otherLanguage), ["gu", "pa", "ta", "und", null, null, null, null]);
  assert.equal(answerLanguage("સામાયિક શું છે?", { app: "hi", before: { language: "en" } }).language, "hi", "the app language is the way back");
});
