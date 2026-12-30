import type { Locale } from "./messages";

const en = {
  tabs: { label: "Quiz pages", explore: "Explore", mine: "My quizzes", board: "Leaders", manage: "Manage" },
  types: { label: "Type of quiz", all: "All", live: "Live", scheduled: "Timed" },
  about: {
    live: "Everyone plays together at the same moment, led by a host. Join from the lobby or with a code.",
    scheduled: "Play by yourself, any time between the start and the closing time.",
  },
  ready: {
    heading: "Before you start", once: "One attempt. The clock keeps running if you leave.", pass: "Score {percent}% or more to pass",
    start: "I’m ready, start",
  },
  mine: {
    next: "Registered and in progress", results: "Finished", none: "You have not joined a quiz yet. Pick one in Explore and it will appear here.", explore: "Explore quizzes",
    played: "Played", passed: "Passed", won: "Won", waiting: "The result appears after {time}", pending: "The result is not ready yet", correct: "{correct} of {total} correct",
    rank: "Rank {rank} of {players}", winner: "Winner", passBadge: "Passed", failBadge: "Not passed", answers: "See the answers", yourScore: "Your score",
    passMark: "Pass mark: {percent}%",
  },
  board: {
    label: "Period", week: "This week", month: "This month", all: "All time", none: "No results for this period yet. Play a quiz, and you could be the first name here.",
    filters: "Filters",
    quiz: "Quizzes",
    sort: "Rank by",
    sorts: { points: "Points", accuracy: "Accuracy", speed: "Speed", quizzes: "Quizzes played" },
    sortHints: { points: "Most points first.", accuracy: "Highest share of correct answers first. At least {count} questions are needed.", speed: "Least time for each question first. At least {count} questions, and half of them correct, are needed.", quizzes: "Most finished quizzes first." },
    size: "People on a page",
    accuracy: "{percent}% correct",
    pace: "{seconds}s each",
    page: "Page {page} of {pages}",
    people: "{count} people",
    previous: "Previous",
    next: "Next",
    yours: "Your place",
    reset: "Clear filters",
    points: "{count} points", detail: "{quizzes} quizzes, {correct} correct answers", you: "You", hidden: "Someone from the community",
    show: "Show my name", showHint: "When this is off, others see your place without your name", note: "Points come from finished quizzes. Everyone starts again each Monday and on the first of each month.",
  },
  options: {
    pass: "Pass mark", none: "None", shuffleQuestions: "Mix the order of the questions for each player", showScore: "Show the score as soon as someone finishes",
  },
  results: { wrong: "{count} wrong", time: "{time} taken" },
};

export type StandingMessages = typeof en;

export const standingMessages: Record<Locale, StandingMessages> = {
  en,
  hi: {
    tabs: { label: "प्रश्नोत्तरी के पेज", explore: "खोजें", mine: "मेरी प्रश्नोत्तरी", board: "रैंकिंग", manage: "प्रबंधन" },
    types: { label: "प्रश्नोत्तरी का प्रकार", all: "सभी", live: "लाइव", scheduled: "समय वाली" },
    about: {
      live: "सब लोग एक ही समय पर साथ खेलते हैं और संचालक चलाता है। प्रतीक्षा कक्ष से या कोड डालकर जुड़ें।",
      scheduled: "शुरू और बंद होने के समय के बीच कभी भी अकेले खेलें।",
    },
    ready: {
      heading: "शुरू करने से पहले", once: "एक ही मौका। बाहर जाने पर भी समय चलता रहता है।", pass: "उत्तीर्ण होने के लिए {percent}% या अधिक",
      start: "मैं तैयार हूँ, शुरू करें",
    },
    mine: {
      next: "पंजीकृत और जारी", results: "पूरी हो चुकी", none: "आप अभी किसी प्रश्नोत्तरी में नहीं जुड़े हैं। ‘खोजें’ में से चुनें, वह यहाँ दिखेगी।", explore: "प्रश्नोत्तरी खोजें",
      played: "खेली", passed: "उत्तीर्ण", won: "जीती", waiting: "परिणाम {time} के बाद दिखेगा", pending: "परिणाम अभी तैयार नहीं है", correct: "{total} में से {correct} सही",
      rank: "{players} खिलाड़ियों में स्थान: {rank}", winner: "विजेता", passBadge: "उत्तीर्ण", failBadge: "उत्तीर्ण नहीं", answers: "उत्तर देखें", yourScore: "आपके अंक",
      passMark: "उत्तीर्ण अंक: {percent}%",
    },
    board: {
      label: "अवधि", week: "इस सप्ताह", month: "इस महीने", all: "अब तक", none: "इस अवधि का कोई परिणाम अभी नहीं है। प्रश्नोत्तरी खेलें, पहला नाम आपका हो सकता है।",
      filters: "छाँटें",
      quiz: "प्रश्नोत्तरी",
      sort: "किसके आधार पर",
      sorts: { points: "अंक", accuracy: "सही उत्तर", speed: "गति", quizzes: "खेली प्रश्नोत्तरी" },
      sortHints: { points: "सबसे ज़्यादा अंक सबसे ऊपर।", accuracy: "जिनके सही उत्तरों का प्रतिशत सबसे ज़्यादा है, वे ऊपर। कम से कम {count} प्रश्न ज़रूरी हैं।", speed: "जो हर प्रश्न में सबसे कम समय लेते हैं, वे ऊपर। कम से कम {count} प्रश्न और आधे उत्तर सही होने चाहिए।", quizzes: "जिन्होंने सबसे ज़्यादा प्रश्नोत्तरियाँ खेलीं, वे ऊपर।" },
      size: "एक पेज पर लोग",
      accuracy: "{percent}% सही",
      pace: "प्रति प्रश्न {seconds} सेकंड",
      page: "पेज {page} / {pages}",
      people: "{count} लोग",
      previous: "पिछला",
      next: "अगला",
      yours: "आपका स्थान",
      reset: "छँटाई हटाएँ",
      points: "{count} अंक", detail: "{quizzes} प्रश्नोत्तरी, {correct} सही उत्तर", you: "आप", hidden: "समुदाय के एक सदस्य",
      show: "मेरा नाम दिखाएँ", showHint: "बंद होने पर दूसरों को आपका स्थान दिखेगा, नाम नहीं", note: "अंक पूरी हो चुकी प्रश्नोत्तरी से मिलते हैं। हर सोमवार और हर महीने की पहली तारीख को गिनती नई शुरू होती है।",
    },
    options: {
      pass: "उत्तीर्ण अंक", none: "कोई नहीं", shuffleQuestions: "हर खिलाड़ी को प्रश्न अलग क्रम में दें", showScore: "पूरा करते ही अंक दिखाएँ",
    },
    results: { wrong: "{count} गलत", time: "{time} लगे" },
  },
  hinglish: {
    tabs: { label: "Quiz pages", explore: "Explore", mine: "Mere quizzes", board: "Leaders", manage: "Manage" },
    types: { label: "Quiz ka type", all: "Sabhi", live: "Live", scheduled: "Timed" },
    about: {
      live: "Sab log ek hi samay par saath khelte hain aur host chalata hai. Lobby se ya code daalkar judein.",
      scheduled: "Start aur closing time ke beech kabhi bhi akele khelein.",
    },
    ready: {
      heading: "Shuru karne se pehle", once: "Ek hi mauka. Bahar jaane par bhi time chalta rehta hai.", pass: "Pass hone ke liye {percent}% ya zyada",
      start: "Main taiyaar hoon, shuru karein",
    },
    mine: {
      next: "Registered aur chalu", results: "Poore ho chuke", none: "Aap abhi kisi quiz mein nahi jude hain. Explore mein se chunein, woh yahan dikhega.", explore: "Quizzes dekhein",
      played: "Khele", passed: "Pass", won: "Jeete", waiting: "Result {time} ke baad dikhega", pending: "Result abhi taiyaar nahi hai", correct: "{total} mein se {correct} sahi",
      rank: "{players} mein se rank {rank}", winner: "Winner", passBadge: "Pass", failBadge: "Pass nahi", answers: "Jawab dekhein", yourScore: "Aapka score",
      passMark: "Pass mark: {percent}%",
    },
    board: {
      label: "Period", week: "Is hafte", month: "Is mahine", all: "Ab tak", none: "Is period ka koi result abhi nahi hai. Quiz khelein, pehla naam aapka ho sakta hai.",
      filters: "Filters",
      quiz: "Quizzes",
      sort: "Kiske hisaab se",
      sorts: { points: "Points", accuracy: "Sahi jawab", speed: "Speed", quizzes: "Khele quizzes" },
      sortHints: { points: "Sabse zyada points sabse upar.", accuracy: "Jinke sabse zyada percent jawab sahi hain, woh upar. Kam se kam {count} sawaal zaroori hain.", speed: "Jo har sawaal mein sabse kam time lete hain, woh upar. Kam se kam {count} sawaal aur aadhe jawab sahi hone chahiye.", quizzes: "Jinhone sabse zyada quizzes poore kiye, woh upar." },
      size: "Ek page par log",
      accuracy: "{percent}% sahi",
      pace: "Har sawaal {seconds}s",
      page: "Page {page} / {pages}",
      people: "{count} log",
      previous: "Pichhla",
      next: "Agla",
      yours: "Aapka sthaan",
      reset: "Filters hatayein",
      points: "{count} points", detail: "{quizzes} quizzes, {correct} sahi jawab", you: "Aap", hidden: "Community ke ek sadasya",
      show: "Mera naam dikhayein", showHint: "Off hone par doosron ko aapki rank dikhegi, naam nahi", note: "Points poore ho chuke quizzes se milte hain. Har Monday aur har mahine ki pehli tareekh ko ginti nayi shuru hoti hai.",
    },
    options: {
      pass: "Pass mark", none: "Koi nahi", shuffleQuestions: "Har player ko sawaal alag order mein dein", showScore: "Poora karte hi score dikhayein",
    },
    results: { wrong: "{count} galat", time: "{time} lage" },
  },
};
