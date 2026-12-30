import type { Locale } from "./messages";

// "{his|hers}" holds the words of Sadhu ji and of Sadhvi ji. wordsOf (teacher.ts) picks one.
const en = {
  presence: { connecting: "Connecting…", online: "Online", offline: "Offline", listening: "Listening…", understanding: "Understanding…", thinking: "Thinking…", typing: "Typing…", speaking: "Speaking…" },
  held: { waiting: "Not sent yet. I will keep it here.", ready: "The connection is back. Shall I send this?", send: "Send", remove: "Remove" },
  // "ask" must match the server's own sentences (backend/src/companion/ways.ts). A test compares them.
  ways: {
    label: "Open this answer further",
    simple: { label: "Simpler", ask: "Explain it more simply." },
    deeper: { label: "Deeper", ask: "Take me a little deeper." },
    story: { label: "As a story", ask: "Explain it with a story." },
  },
  resume: { text: "Last time we spoke about {topic}. Shall we continue?", button: "Yes, continue", ask: "Tell me more about {topic}" },
  lotus: { count: "{count} of {total} petals open", hint: "A petal opens each time we talk about a new topic. There is no hurry." },
  memory: {
    title: "What is remembered", open: "See what is remembered", topics: "We have talked about", none: "Nothing yet. A topic appears here after we talk about it.",
    keep: "Remember between visits", keepHint: "Only the topics, your choice below, and the name. Never your questions or the answers.",
    off: "Nothing is remembered. Every visit starts fresh.",
    depth: "How should I explain?", depths: { simple: "Simply", normal: "Normally", deeper: "In depth" },
    name: "What should I call you?", nameHint: "Used only for the greeting. It is never sent to the AI service.", save: "Save", saved: "Saved.",
    forget: "Forget everything", forgotten: "Everything is forgotten.", failed: "This could not be saved. Check your connection and try again.",
  },
  end: { button: "That is all for today", title: "A verse to take with you", today: "Today we talked about", done: "Jai Jinendra", stay: "Ask one more thing" },
};

export type TeacherMessages = typeof en;

export const teacherMessages: Record<Locale, TeacherMessages> = {
  en,
  hi: {
    presence: { connecting: "जुड़ {रहे|रही} हैं…", online: "ऑनलाइन", offline: "ऑफ़लाइन", listening: "सुन {रहे|रही} हैं…", understanding: "समझ {रहे|रही} हैं…", thinking: "सोच {रहे|रही} हैं…", typing: "लिख {रहे|रही} हैं…", speaking: "बोल {रहे|रही} हैं…" },
    held: { waiting: "अभी भेजा नहीं गया। मैं इसे यहीं {रखूँगा|रखूँगी}।", ready: "इंटरनेट फिर जुड़ गया। क्या इसे भेज दूँ?", send: "भेजें", remove: "हटाएँ" },
    ways: {
      label: "इस उत्तर को और खोलें",
      simple: { label: "और सरल", ask: "इसे और सरल शब्दों में समझाइए।" },
      deeper: { label: "गहराई से", ask: "इसे थोड़ा गहराई से समझाइए।" },
      story: { label: "कहानी से", ask: "इसे किसी कहानी से समझाइए।" },
    },
    resume: { text: "पिछली बार हमारी बात इस विषय पर हुई थी: {topic}। आगे बढ़ें?", button: "हाँ, आगे बताइए", ask: "{topic} के बारे में और बताइए" },
    lotus: { count: "{total} में से {count} पंखुड़ियाँ खिलीं", hint: "किसी नए विषय पर बात होने पर एक पंखुड़ी खिलती है। कोई जल्दी नहीं है।" },
    memory: {
      title: "क्या याद रखा गया है", open: "देखें क्या याद रखा गया है", topics: "इन विषयों पर बात हुई", none: "अभी कुछ नहीं। किसी विषय पर बात होने के बाद वह यहाँ दिखेगा।",
      keep: "अगली बार के लिए याद रखें", keepHint: "केवल विषय, नीचे की आपकी पसंद और नाम। आपके प्रश्न या उत्तर कभी नहीं।",
      off: "कुछ भी याद नहीं रखा जा रहा। हर बार नई शुरुआत होगी।",
      depth: "मैं कैसे समझाऊँ?", depths: { simple: "सरल", normal: "सामान्य", deeper: "गहराई से" },
      name: "मैं आपको क्या कहकर बुलाऊँ?", nameHint: "केवल अभिवादन के लिए। यह AI सेवा को कभी नहीं भेजा जाता।", save: "सहेजें", saved: "सहेज लिया।",
      forget: "सब भूल जाएँ", forgotten: "सब कुछ भुला दिया गया।", failed: "यह सहेजा नहीं जा सका। इंटरनेट देखकर फिर कोशिश करें।",
    },
    end: { button: "आज के लिए इतना ही", title: "जाते-जाते एक गाथा", today: "आज इन विषयों पर बात हुई", done: "जय जिनेन्द्र", stay: "एक बात और पूछनी है" },
  },
  hinglish: {
    presence: { connecting: "Jud {rahe|rahi} hain…", online: "Online", offline: "Offline", listening: "Sun {rahe|rahi} hain…", understanding: "Samajh {rahe|rahi} hain…", thinking: "Soch {rahe|rahi} hain…", typing: "Likh {rahe|rahi} hain…", speaking: "Bol {rahe|rahi} hain…" },
    held: { waiting: "Abhi bheja nahi gaya. Main ise yahin {rakhunga|rakhungi}.", ready: "Internet phir jud gaya. Kya ise bhej doon?", send: "Bhejein", remove: "Hatayein" },
    ways: {
      label: "Is answer ko aur kholein",
      simple: { label: "Aur saral", ask: "Ise aur saral shabdon mein samjhaiye." },
      deeper: { label: "Gehraai se", ask: "Ise thoda gehraai se samjhaiye." },
      story: { label: "Kahani se", ask: "Ise kisi kahani se samjhaiye." },
    },
    resume: { text: "Pichhli baar hamari baat is topic par hui thi: {topic}. Aage badhein?", button: "Haan, aage bataiye", ask: "{topic} ke baare mein aur bataiye" },
    lotus: { count: "{total} mein se {count} pankhudiyan khili", hint: "Kisi naye topic par baat hone par ek pankhudi khilti hai. Koi jaldi nahi hai." },
    memory: {
      title: "Kya yaad rakha gaya hai", open: "Dekhein kya yaad rakha gaya hai", topics: "In topics par baat hui", none: "Abhi kuch nahi. Kisi topic par baat hone ke baad woh yahan dikhega.",
      keep: "Agli baar ke liye yaad rakhein", keepHint: "Sirf topics, neeche ki aapki pasand aur naam. Aapke sawaal ya answers kabhi nahi.",
      off: "Kuch bhi yaad nahi rakha ja raha. Har baar nayi shuruaat hogi.",
      depth: "Main kaise samjhaun?", depths: { simple: "Saral", normal: "Normal", deeper: "Gehraai se" },
      name: "Main aapko kya kehkar bulaun?", nameHint: "Sirf greeting ke liye. Yeh AI service ko kabhi nahi bheja jaata.", save: "Save karein", saved: "Save ho gaya.",
      forget: "Sab bhool jayein", forgotten: "Sab kuch bhula diya gaya.", failed: "Yeh save nahi ho saka. Connection check karke phir koshish karein.",
    },
    end: { button: "Aaj ke liye itna hi", title: "Jaate-jaate ek gatha", today: "Aaj in topics par baat hui", done: "Jai Jinendra", stay: "Ek baat aur poochni hai" },
  },
};
