import type { Locale } from "./messages";

const en = {
  views: { label: "Result", answer: "Answer", board: "Ranking" }, chart: "How everyone answered", chose: "{count} chose {option}", noAnswer: "{count} did not answer",
  gained: "+{points} points", streak: "{count} in a row", up: "Up {count}", down: "Down {count}", place: "Your place", ofPlayers: "of {players}", onlyYou: "Only you can see this card.",
  best: "Points", podium: "Winners", others: "Next places", you: "You", read: "Read the question. Answers open in {count}.",
  behind: "{points} points behind the next place", showAnswer: "Show the answer", showBoard: "Show the ranking", scan: "Scan to join",
  recap: { heading: "All questions", right: "{right} of {answered} were right", nobody: "Nobody answered", hardest: "Hardest question" },
};

export type LiveMessages = typeof en;

export const liveMessages: Record<Locale, LiveMessages> = {
  en,
  hi: {
    views: { label: "परिणाम", answer: "उत्तर", board: "रैंकिंग" }, chart: "सबने क्या चुना", chose: "{option}: {count} ने चुना", noAnswer: "{count} ने उत्तर नहीं दिया",
    gained: "+{points} अंक", streak: "लगातार {count} सही", up: "{count} ऊपर", down: "{count} नीचे", place: "आपका स्थान", ofPlayers: "{players} में से", onlyYou: "यह कार्ड केवल आपको दिखता है।",
    best: "अंक", podium: "विजेता", others: "इनके बाद", you: "आप", read: "प्रश्न पढ़ें। {count} सेकंड में उत्तर दे सकेंगे।",
    behind: "अगले स्थान से {points} अंक पीछे", showAnswer: "उत्तर दिखाएँ", showBoard: "रैंकिंग दिखाएँ", scan: "जुड़ने के लिए स्कैन करें",
    recap: { heading: "सभी प्रश्न", right: "{answered} में से {right} सही", nobody: "किसी ने उत्तर नहीं दिया", hardest: "सबसे कठिन प्रश्न" },
  },
  hinglish: {
    views: { label: "Result", answer: "Jawab", board: "Ranking" }, chart: "Sabne kya chuna", chose: "{option}: {count} ne chuna", noAnswer: "{count} ne jawab nahi diya",
    gained: "+{points} points", streak: "Lagataar {count} sahi", up: "{count} upar", down: "{count} neeche", place: "Aapka sthaan", ofPlayers: "{players} mein se", onlyYou: "Yeh card sirf aapko dikhta hai.",
    best: "Points", podium: "Winners", others: "Inke baad", you: "Aap", read: "Sawaal padhein. {count} second mein jawab de sakenge.",
    behind: "Agle sthaan se {points} points peeche", showAnswer: "Jawab dikhayein", showBoard: "Ranking dikhayein", scan: "Judne ke liye scan karein",
    recap: { heading: "Sabhi sawaal", right: "{answered} mein se {right} sahi", nobody: "Kisi ne jawab nahi diya", hardest: "Sabse kathin sawaal" },
  },
};
