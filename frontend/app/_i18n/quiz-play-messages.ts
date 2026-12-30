import type { Locale } from "./messages";

// Words for the two kinds of quiz: joining, the lobby, the rules, going out, the end, and what the maker chooses and sees.
const en = {
  join: {
    heading: "Join with a code", code: "6-character code", join: "Join", hint: "Letters and numbers, small or capital",
    problems: {
      badCode: "No quiz has this code. Check it and try again.", started: "This quiz has already started, and nobody can join now.", ended: "This quiz is over.",
      removed: "The host removed you from this quiz.", often: "Too many tries. Wait a minute, then try again.",
    },
    enter: "Open the lobby", leave: "Leave the lobby", closed: "This quiz is closed.", early: "This quiz has not opened yet.", late: "The time to join is over.",
  },
  lobby: {
    starts: "Starts in", now: "Starting...", waiting: "The quiz starts soon. Please wait.", itself: "It starts by itself. Keep this page open.", start: "Start now", later: "5 minutes later",
    count: "{count} here", signed: "{count} joining", as: "Others see you as {name}", nobody: "Waiting for the first person",
  },
  warmUp: { heading: "Warm up while you wait", note: "Just for fun. No points.", next: "Another one", done: "Nicely warmed up!" },
  rules: {
    label: "Rules", questions: "{count} questions", seconds: "{seconds} s each", upTo: "up to {seconds} s each", whole: "{minutes} min in all", speed: "Fast answers earn more", equal: "Same points for all",
    minus: "Wrong answer: −{points}", double: "Last question counts double", stay: "Nobody goes out", wrong: "Wrong answer: out", lowest: "Lowest few leave after every {count} questions", together: "Open the lotus together",
  },
  play: {
    stillIn: "{count} of {total} still in", double: "Double points", skip: "Skip", reached: "You reached question {number}", watch: "Well played! Keep watching, and answer for practice.", practice: "Practice. No points.",
    practiceRight: "Right! That was practice.", spared: "Nobody got it right, so everyone stays in.", kept: "Your connection was lost, so you stay in this once.", outNow: "{count} went out", outNone: "Nobody went out",
    roundEnds: "The lowest few leave after this question", lotus: "Our lotus", lotusShare: "{percent}% open", lotusDone: "We opened the lotus together!", lotusAlmost: "Together we opened {percent}% of the lotus.",
  },
  end: {
    right: "Right", wrong: "Wrong", missed: "Not answered", time: "Time", streak: "Best streak", practise: "Practise my mistakes ({count})", opens: "The answers open {time}", opensSoon: "The answers open when the quiz closes.",
    hardest: "The hardest question", hardestNote: "{right} of {answered} got it right", allRight: "All right! Nothing to practise.", winner: "Last one standing",
  },
  make: {
    kinds: { scheduled: "Timed quiz", live: "Live quiz" },
    kindHints: { scheduled: "Opens at a time you set. Everyone plays on their own.", live: "Everyone plays the same question together." },
    preset: "Start from", presets: { race: "Race", relaxed: "Relaxed", last: "Last one standing", test: "Test" },
    presetHints: { race: "Fast answers earn more. The last question counts double.", relaxed: "More time, same points, no ranking.", last: "A wrong answer puts you out. One stays to the end.", test: "20 minutes for all questions. Answers after it closes." },
    who: "Who can play", audiences: { code: "People with the code", everyone: "Everyone with an account" },
    time: "Time", perQuestion: "For each question", whole: "For the whole quiz", minutes: "{count} min", percent: "{count}%",
    elimination: "Going out", eliminations: { off: "Nobody", wrong: "After a wrong answer", lowest: "Lowest few each round" },
    eliminationHints: { off: "Everyone plays to the end.", wrong: "If nobody is right, nobody goes. A lost connection is forgiven once.", lowest: "Equal scores stay in. Nobody goes out after the last question." },
    round: "Questions in a round", share: "How many leave", roundShort: "Add more questions than one round has ({count})",
    board: "Ranking", boards: { all: "Everyone", top: "Top three only", off: "Off" }, boardHint: "Only quizzes with the full ranking count for Leaders.",
    more: { wrong: "Points off for a wrong answer", shuffleOptions: "Mix the order of the options", double: "Double points for the last question", together: "Open a lotus together", togetherHint: "Every right answer opens it a little more.", joinUntil: "People can start until", any: "The end", after: "{count} min after the start", remind: "Reminder before the start", hour: "1 hour", day: "1 day" },
    copyCode: "Copy the code", copied: "Copied", tryIt: "Try it. Tap an answer.", tryAgain: "Clear",
  },
  report: {
    played: "Played", average: "Average right", finished: "Finished", spread: "How people did", spreadText: "{from} to {to} percent right: {count}", questions: "Each question", success: "{percent}% right",
    missing: "Not finished yet ({count})", missingNote: "Signed up or started, but not finished.", out: "Out in question {number}",
    excel: "Excel", csv: "CSV", one: "Download these results", oneHint: "Has each person’s name, time, score, and answers. No phone numbers or birth dates.",
    many: "Download results for a period", from: "From", to: "To", format: "File", get: "Download", saved: "Saved on this device.",
    problems: { range: "Choose up to 92 days, with the first day before the last.", none: "No quiz has results in these days.", much: "That is too many quizzes for one file. Choose fewer days.", often: "Too many downloads. Wait a minute.", failed: "The file could not be downloaded." }, file: "Quiz results",
  },
};

export type QuizPlayMessages = typeof en;

export const quizPlayMessages: Record<Locale, QuizPlayMessages> = {
  en,
  hi: {
    join: {
      heading: "कोड से जुड़ें", code: "6 अक्षरों का कोड", join: "जुड़ें", hint: "अंग्रेज़ी अक्षर और अंक, छोटे या बड़े",
      problems: {
        badCode: "इस कोड की कोई प्रश्नोत्तरी नहीं है। कोड देखकर फिर डालें।", started: "यह प्रश्नोत्तरी शुरू हो चुकी है। अब कोई नहीं जुड़ सकता।", ended: "यह प्रश्नोत्तरी पूरी हो चुकी है।",
        removed: "संचालक ने आपको इस प्रश्नोत्तरी से हटा दिया है।", often: "बहुत बार कोशिश हुई। एक मिनट रुककर फिर करें।",
      },
      enter: "प्रतीक्षा कक्ष खोलें", leave: "बाहर जाएँ", closed: "यह प्रश्नोत्तरी बंद हो चुकी है।", early: "यह प्रश्नोत्तरी अभी खुली नहीं है।", late: "जुड़ने का समय निकल गया है।",
    },
    lobby: {
      starts: "शुरू होने में", now: "शुरू हो रही है...", waiting: "प्रश्नोत्तरी जल्द शुरू होगी। कृपया रुकें।", itself: "यह अपने आप शुरू होगी। यह पेज खुला रखें।", start: "अभी शुरू करें", later: "5 मिनट बाद",
      count: "{count} लोग आ गए", signed: "{count} लोग जुड़ेंगे", as: "दूसरों को आपका नाम {name} दिखेगा", nobody: "पहले व्यक्ति का इंतज़ार है",
    },
    warmUp: { heading: "तब तक एक आसान प्रश्न", note: "बस अभ्यास के लिए। अंक नहीं।", next: "एक और", done: "बहुत बढ़िया, तैयारी हो गई!" },
    rules: {
      label: "नियम", questions: "{count} प्रश्न", seconds: "हर एक के {seconds} सेकंड", upTo: "हर एक के {seconds} सेकंड तक", whole: "कुल {minutes} मिनट", speed: "जल्दी उत्तर, ज़्यादा अंक", equal: "सबको बराबर अंक",
      minus: "गलत उत्तर: −{points}", double: "आखिरी प्रश्न के दुगुने अंक", stay: "कोई बाहर नहीं होगा", wrong: "गलत उत्तर पर बाहर", lowest: "हर {count} प्रश्न बाद सबसे कम अंक वाले बाहर", together: "मिलकर कमल खिलाएँ",
    },
    play: {
      stillIn: "{total} में से {count} खेल में", double: "दुगुने अंक", skip: "छोड़ें", reached: "आप प्रश्न {number} तक पहुँचे", watch: "बहुत अच्छा खेले! देखते रहें और अभ्यास के लिए उत्तर दें।", practice: "अभ्यास। अंक नहीं।",
      practiceRight: "सही! यह अभ्यास था।", spared: "किसी का उत्तर सही नहीं था, इसलिए सब खेल में हैं।", kept: "आपका इंटरनेट टूट गया था, इसलिए इस बार आप खेल में हैं।", outNow: "{count} बाहर हुए", outNone: "कोई बाहर नहीं हुआ",
      roundEnds: "इस प्रश्न के बाद सबसे कम अंक वाले बाहर होंगे", lotus: "हमारा कमल", lotusShare: "{percent}% खिला", lotusDone: "हमने मिलकर कमल खिला दिया!", lotusAlmost: "हमने मिलकर कमल {percent}% खिलाया।",
    },
    end: {
      right: "सही", wrong: "गलत", missed: "उत्तर नहीं दिया", time: "समय", streak: "लगातार सही", practise: "गलतियों का अभ्यास करें ({count})", opens: "उत्तर {time} पर खुलेंगे", opensSoon: "प्रश्नोत्तरी बंद होने पर उत्तर खुलेंगे।",
      hardest: "सबसे कठिन प्रश्न", hardestNote: "{answered} में से {right} सही", allRight: "सब सही! अभ्यास की ज़रूरत नहीं।", winner: "आखिर तक टिके",
    },
    make: {
      kinds: { scheduled: "समय वाली प्रश्नोत्तरी", live: "लाइव प्रश्नोत्तरी" },
      kindHints: { scheduled: "आपके तय समय पर खुलती है। सब अपने-आप खेलते हैं।", live: "सब एक ही प्रश्न साथ में खेलते हैं।" },
      preset: "यहाँ से शुरू करें", presets: { race: "दौड़", relaxed: "आराम से", last: "आखिर तक कौन", test: "परीक्षा" },
      presetHints: { race: "जल्दी उत्तर पर ज़्यादा अंक। आखिरी प्रश्न के दुगुने।", relaxed: "ज़्यादा समय, बराबर अंक, रैंकिंग नहीं।", last: "गलत उत्तर पर बाहर। एक आखिर तक रहता है।", test: "सब प्रश्नों के लिए 20 मिनट। बंद होने पर उत्तर।" },
      who: "कौन खेल सकता है", audiences: { code: "जिनके पास कोड है", everyone: "हर खाताधारक" },
      time: "समय", perQuestion: "हर प्रश्न का", whole: "पूरी प्रश्नोत्तरी का", minutes: "{count} मिनट", percent: "{count}%",
      elimination: "बाहर होना", eliminations: { off: "कोई नहीं", wrong: "गलत उत्तर पर", lowest: "हर दौर में सबसे कम अंक वाले" },
      eliminationHints: { off: "सब आखिर तक खेलेंगे।", wrong: "किसी का उत्तर सही न हो, तो कोई बाहर नहीं होगा। इंटरनेट टूटने पर एक बार छूट है।", lowest: "बराबर अंक वाले खेल में रहेंगे। आखिरी प्रश्न के बाद कोई बाहर नहीं होगा।" },
      round: "एक दौर में प्रश्न", share: "कितने बाहर हों", roundShort: "एक दौर ({count}) से ज़्यादा प्रश्न जोड़ें",
      board: "रैंकिंग", boards: { all: "सबकी", top: "केवल पहले तीन", off: "बंद" }, boardHint: "पूरी रैंकिंग वाली प्रश्नोत्तरी ही मुख्य रैंकिंग में गिनी जाती है।",
      more: { wrong: "गलत उत्तर पर कितने अंक कटें", shuffleOptions: "विकल्पों का क्रम बदलें", double: "आखिरी प्रश्न के दुगुने अंक", together: "मिलकर कमल खिलाएँ", togetherHint: "हर सही उत्तर से कमल थोड़ा और खिलता है।", joinUntil: "कब तक शुरू कर सकते हैं", any: "अंत तक", after: "शुरू से {count} मिनट", remind: "शुरू होने से पहले याद दिलाएँ", hour: "1 घंटा", day: "1 दिन" },
      copyCode: "कोड कॉपी करें", copied: "कॉपी हो गया", tryIt: "खेलकर देखें। कोई उत्तर दबाएँ।", tryAgain: "हटाएँ",
    },
    report: {
      played: "खेले", average: "औसत सही", finished: "पूरी की", spread: "सबने कैसा किया", spreadText: "{from} से {to} प्रतिशत सही: {count}", questions: "हर प्रश्न", success: "{percent}% सही",
      missing: "अभी पूरी नहीं की ({count})", missingNote: "नाम दिया या शुरू की, पर पूरी नहीं की।", out: "प्रश्न {number} में बाहर",
      excel: "Excel", csv: "CSV", one: "यह परिणाम डाउनलोड करें", oneHint: "इसमें हर व्यक्ति का नाम, समय, अंक और उत्तर हैं। फ़ोन नंबर और जन्मतिथि नहीं हैं।",
      many: "कई दिनों के परिणाम डाउनलोड करें", from: "से", to: "तक", format: "फ़ाइल", get: "डाउनलोड करें", saved: "इस डिवाइस पर सहेजा गया।",
      problems: { range: "ज़्यादा से ज़्यादा 92 दिन चुनें। पहला दिन आखिरी दिन से पहले हो।", none: "इन दिनों का कोई परिणाम नहीं है।", much: "एक फ़ाइल के लिए बहुत ज़्यादा प्रश्नोत्तरी हैं। कम दिन चुनें।", often: "बहुत बार डाउनलोड हुआ। एक मिनट रुकें।", failed: "फ़ाइल डाउनलोड नहीं हो सकी।" }, file: "प्रश्नोत्तरी परिणाम",
    },
  },
  hinglish: {
    join: {
      heading: "Code se judein", code: "6 characters ka code", join: "Judein", hint: "Letters aur numbers, chhote ya bade",
      problems: {
        badCode: "Is code ka koi quiz nahi hai. Code dekhkar dobara daalein.", started: "Yeh quiz shuru ho chuka hai. Ab koi nahi jud sakta.", ended: "Yeh quiz poora ho chuka hai.",
        removed: "Host ne aapko is quiz se hata diya hai.", often: "Bahut baar try hua. Ek minute rukkar dobara karein.",
      },
      enter: "Lobby kholein", leave: "Lobby se jaayein", closed: "Yeh quiz band ho chuka hai.", early: "Yeh quiz abhi khula nahi hai.", late: "Judne ka time nikal gaya hai.",
    },
    lobby: {
      starts: "Shuru hone mein", now: "Shuru ho raha hai...", waiting: "Quiz jaldi shuru hoga. Thoda rukein.", itself: "Yeh apne aap shuru hoga. Yeh page khula rakhein.", start: "Abhi shuru karein", later: "5 minute baad",
      count: "{count} log aa gaye", signed: "{count} log judenge", as: "Doosron ko aapka naam {name} dikhega", nobody: "Pehle vyakti ka intezaar hai",
    },
    warmUp: { heading: "Tab tak ek aasaan sawaal", note: "Bas practice ke liye. Points nahi.", next: "Ek aur", done: "Bahut badhiya, taiyaari ho gayi!" },
    rules: {
      label: "Rules", questions: "{count} sawaal", seconds: "Har ek ke {seconds} second", upTo: "Har ek ke {seconds} second tak", whole: "Kul {minutes} minute", speed: "Jaldi jawab, zyada points", equal: "Sabko barabar points",
      minus: "Galat jawab: −{points}", double: "Aakhri sawaal ke double points", stay: "Koi bahar nahi hoga", wrong: "Galat jawab par bahar", lowest: "Har {count} sawaal baad sabse kam points wale bahar", together: "Milkar kamal khilayein",
    },
    play: {
      stillIn: "{total} mein se {count} khel mein", double: "Double points", skip: "Chhodein", reached: "Aap sawaal {number} tak pahunche", watch: "Bahut achha khele! Dekhte rahein aur practice ke liye jawab dein.", practice: "Practice. Points nahi.",
      practiceRight: "Sahi! Yeh practice tha.", spared: "Kisi ka jawab sahi nahi tha, isliye sab khel mein hain.", kept: "Aapka internet toot gaya tha, isliye is baar aap khel mein hain.", outNow: "{count} bahar hue", outNone: "Koi bahar nahi hua",
      roundEnds: "Is sawaal ke baad sabse kam points wale bahar honge", lotus: "Hamara kamal", lotusShare: "{percent}% khila", lotusDone: "Humne milkar kamal khila diya!", lotusAlmost: "Humne milkar kamal {percent}% khilaya.",
    },
    end: {
      right: "Sahi", wrong: "Galat", missed: "Jawab nahi diya", time: "Time", streak: "Lagataar sahi", practise: "Galtiyon ki practice karein ({count})", opens: "Jawab {time} par khulenge", opensSoon: "Quiz band hone par jawab khulenge.",
      hardest: "Sabse kathin sawaal", hardestNote: "{answered} mein se {right} sahi", allRight: "Sab sahi! Practice ki zaroorat nahi.", winner: "Aakhir tak tike",
    },
    make: {
      kinds: { scheduled: "Timed quiz", live: "Live quiz" },
      kindHints: { scheduled: "Aapke set kiye time par khulta hai. Sab apne aap khelte hain.", live: "Sab ek hi sawaal saath mein khelte hain." },
      preset: "Yahan se shuru karein", presets: { race: "Race", relaxed: "Aaraam se", last: "Aakhir tak kaun", test: "Test" },
      presetHints: { race: "Jaldi jawab par zyada points. Aakhri sawaal ke double.", relaxed: "Zyada time, barabar points, ranking nahi.", last: "Galat jawab par bahar. Ek aakhir tak rehta hai.", test: "Sab sawaalon ke liye 20 minute. Band hone par jawab." },
      who: "Kaun khel sakta hai", audiences: { code: "Jinke paas code hai", everyone: "Har account wala" },
      time: "Time", perQuestion: "Har sawaal ka", whole: "Poore quiz ka", minutes: "{count} min", percent: "{count}%",
      elimination: "Bahar hona", eliminations: { off: "Koi nahi", wrong: "Galat jawab par", lowest: "Har round mein sabse kam points wale" },
      eliminationHints: { off: "Sab aakhir tak khelenge.", wrong: "Kisi ka jawab sahi na ho, to koi bahar nahi hoga. Internet tootne par ek baar chhoot hai.", lowest: "Barabar points wale khel mein rahenge. Aakhri sawaal ke baad koi bahar nahi hoga." },
      round: "Ek round mein sawaal", share: "Kitne bahar hon", roundShort: "Ek round ({count}) se zyada sawaal jodein",
      board: "Ranking", boards: { all: "Sabki", top: "Sirf top three", off: "Off" }, boardHint: "Poori ranking wale quiz hi Leaders mein ginte hain.",
      more: { wrong: "Galat jawab par kitne points katein", shuffleOptions: "Options ka order badlein", double: "Aakhri sawaal ke double points", together: "Milkar kamal khilayein", togetherHint: "Har sahi jawab se kamal thoda aur khilta hai.", joinUntil: "Kab tak shuru kar sakte hain", any: "Ant tak", after: "Shuru se {count} min", remind: "Shuru hone se pehle yaad dilaayein", hour: "1 ghanta", day: "1 din" },
      copyCode: "Code copy karein", copied: "Copy ho gaya", tryIt: "Khelkar dekhein. Koi jawab dabayein.", tryAgain: "Hatayein",
    },
    report: {
      played: "Khele", average: "Average sahi", finished: "Poora kiya", spread: "Sabne kaisa kiya", spreadText: "{from} se {to} percent sahi: {count}", questions: "Har sawaal", success: "{percent}% sahi",
      missing: "Abhi poora nahi kiya ({count})", missingNote: "Naam diya ya shuru kiya, par poora nahi kiya.", out: "Sawaal {number} mein bahar",
      excel: "Excel", csv: "CSV", one: "Yeh results download karein", oneHint: "Ismein har vyakti ka naam, time, score aur jawab hain. Phone number aur janm tithi nahi hain.",
      many: "Kai dinon ke results download karein", from: "Se", to: "Tak", format: "File", get: "Download karein", saved: "Is device par save ho gaya.",
      problems: { range: "Zyada se zyada 92 din chunein. Pehla din aakhri din se pehle ho.", none: "In dinon ka koi result nahi hai.", much: "Ek file ke liye bahut zyada quizzes hain. Kam din chunein.", often: "Bahut baar download hua. Ek minute rukein.", failed: "File download nahi ho saki." }, file: "Quiz results",
    },
  },
};
