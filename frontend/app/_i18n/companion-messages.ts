import type { Locale } from "./messages";

// "{his|hers}" holds the words of Sadhu ji and of Sadhvi ji. wordsOf (teacher.ts) picks one before anything is shown or read.
const en = {
  name: "{Sadhu|Sadhvi} ji", badge: "AI",
  welcome: "Jai Jinendra, {name}!", intro: "What would you like to know today? Ask anything about Jain dharma.",
  ask: "Ask about Jain dharma", send: "Send", stop: "Stop", back: "Back to Home",
  starters: ["What does the Navkar Mantra mean?", "How do I do a Samayik?", "Why do Jains celebrate Diwali?", "What is Anekantavada?"],
  thinking: "Thinking about your question", retry: "Try again", close: "Close", expand: "Open as a full page",
  preparing: "Preparing the voice", noVoice: "The voice is not available now. The answer is here to read.", listen: "Read aloud", stopListening: "Stop reading", speak: "Speak your question", listening: "Listening...", understanding: "Understanding...", sayAgain: "That did not work. Please say it once more.", noSpeech: "I could not hear that. Speak a little closer to the phone, or type instead.",
  more: "More topics", copy: "Copy", copied: "Copied",
  usedUp: "We have talked a lot for now. I can answer freely again at {time}. Until then, I can still explain the main topics.", doneSpeaking: "Done speaking",
  streak: "{count}-day streak", startStreak: "Practise today to start a streak", week: "Practice in the last 7 days",
  practice: {
    heading: "Practice", back: "Back to Quizzes", failed: "Questions could not be prepared. Check your connection and try again.", intro: "No timer and no ranking. Each answer comes with an explanation.", topic: "Topic", mixed: "A mix of everything", own: "Or type your own topic", ownHint: "For example: Mahavir Swami and forgiveness",
    few: "The notes have few questions on one topic, so questions on other topics fill the rest.",
    count: "Questions", start: "Start practice", making: "Preparing your questions...", next: "Next question", finish: "See my score", score: "{correct} of {total} correct",
    great: "Wonderful! You know this well.", good: "Good work. A little more practice and you’ll have it.", keep: "Every question teaches something. Try again whenever you like.",
    again: "Another quiz", explain: "Explain this more", explainPrompt: "Please explain this in more detail: {question}", right: "Correct!", wrong: "Not quite.",
    aiMade: "AI wrote these questions from the study notes. A teacher has not checked them.", noteMade: "Questions from the study notes",
  },
  suggest: { heading: "Suggest questions", intro: "Adds draft questions from the study notes. Check every one before you publish.", topic: "Topic (optional)", add: "Add 5 questions", failed: "Questions could not be added. Please try again." },
};

export type CompanionMessages = typeof en;

export const companionMessages: Record<Locale, CompanionMessages> = {
  en,
  hi: {
    name: "{साधु|साध्वी} जी", badge: "AI",
    welcome: "जय जिनेन्द्र, {name}!", intro: "आज आप क्या जानना चाहेंगे? जैन धर्म के बारे में कुछ भी पूछें।",
    ask: "जैन धर्म के बारे में पूछें", send: "भेजें", stop: "रोकें", back: "होम पर वापस",
    starters: ["नवकार मंत्र का अर्थ क्या है?", "सामायिक कैसे करें?", "जैन दीपावली क्यों मनाते हैं?", "अनेकांतवाद क्या है?"],
    thinking: "आपके प्रश्न पर विचार हो रहा है", retry: "फिर कोशिश करें", close: "बंद करें", expand: "पूरे पेज में खोलें",
    preparing: "आवाज़ तैयार हो रही है", noVoice: "आवाज़ अभी उपलब्ध नहीं है। उत्तर यहाँ पढ़ सकते हैं।", listen: "पढ़कर सुनाएँ", stopListening: "पढ़ना रोकें", speak: "बोलकर पूछें", listening: "सुन {रहे|रही} हैं...", understanding: "समझ {रहे|रही} हैं...", sayAgain: "यह नहीं हो पाया। कृपया एक बार फिर बोलें।", noSpeech: "आवाज़ नहीं सुनाई दी। फ़ोन के थोड़ा पास बोलें या लिखकर पूछें।",
    more: "और विषय", copy: "कॉपी करें", copied: "कॉपी हो गया",
    usedUp: "अभी हमारी काफ़ी बातें हो गईं। {time} से फिर खुलकर बात करेंगे। तब तक मैं मुख्य विषय समझा {सकता|सकती} हूँ।", doneSpeaking: "बोलना पूरा हुआ",
    streak: "लगातार {count} दिन", startStreak: "आज अभ्यास करके सिलसिला शुरू करें", week: "पिछले 7 दिनों का अभ्यास",
    practice: {
      heading: "अभ्यास", back: "प्रश्नोत्तरी पर वापस", failed: "प्रश्न तैयार नहीं हो सके। इंटरनेट देखकर फिर कोशिश करें।", intro: "न समय की सीमा, न रैंक। हर उत्तर के साथ समझ भी मिलेगी।", topic: "विषय", mixed: "सब कुछ मिलाकर", own: "या अपना विषय लिखें", ownHint: "जैसे: महावीर स्वामी और क्षमा",
      few: "नोट्स में एक विषय पर कम प्रश्न हैं, इसलिए बाकी प्रश्न दूसरे विषयों से होंगे।",
      count: "प्रश्न", start: "अभ्यास शुरू करें", making: "आपके प्रश्न तैयार हो रहे हैं...", next: "अगला प्रश्न", finish: "मेरा स्कोर देखें", score: "{total} में से {correct} सही",
      great: "बहुत सुंदर! आपको यह अच्छी तरह आता है।", good: "अच्छा प्रयास। थोड़ा और अभ्यास करें, आ जाएगा।", keep: "हर प्रश्न कुछ सिखाता है। जब चाहें फिर कोशिश करें।",
      again: "एक और प्रश्नोत्तरी", explain: "और समझाएँ", explainPrompt: "कृपया इसे विस्तार से समझाएँ: {question}", right: "सही!", wrong: "यह सही नहीं है।",
      aiMade: "AI ने ये प्रश्न अध्ययन नोट्स से बनाए हैं। किसी शिक्षक ने इन्हें नहीं जाँचा है।", noteMade: "अध्ययन नोट्स के प्रश्न",
    },
    suggest: { heading: "प्रश्नों के सुझाव", intro: "अध्ययन नोट्स से ड्राफ़्ट प्रश्न जोड़ता है। प्रकाशित करने से पहले हर प्रश्न जाँचें।", topic: "विषय (वैकल्पिक)", add: "5 प्रश्न जोड़ें", failed: "प्रश्न नहीं जुड़ सके। फिर कोशिश करें।" },
  },
  hinglish: {
    name: "{Sadhu|Sadhvi} ji", badge: "AI",
    welcome: "Jai Jinendra, {name}!", intro: "Aaj aap kya jaanna chahenge? Jain dharm ke baare mein kuch bhi poochein.",
    ask: "Jain dharm ke baare mein poochein", send: "Bhejein", stop: "Rokein", back: "Home par wapas",
    starters: ["Navkar Mantra ka arth kya hai?", "Samayik kaise karein?", "Jain Diwali kyun manate hain?", "Anekantvad kya hai?"],
    thinking: "Aapke sawaal par vichaar ho raha hai", retry: "Phir koshish karein", close: "Band karein", expand: "Poore page mein kholein",
    preparing: "Awaaz taiyaar ho rahi hai", noVoice: "Awaaz abhi available nahi hai. Answer yahan padh sakte hain.", listen: "Padhkar sunayein", stopListening: "Padhna rokein", speak: "Bolkar poochein", listening: "Sun {rahe|rahi} hain...", understanding: "Samajh {rahe|rahi} hain...", sayAgain: "Yeh nahi ho paya. Kripya ek baar phir bolein.", noSpeech: "Awaaz nahi sunayi di. Phone ke thoda paas bolein ya likhkar poochein.",
    more: "Aur topics", copy: "Copy karein", copied: "Copy ho gaya",
    usedUp: "Abhi hamari kaafi baatein ho gayin. {time} se phir khulkar baat karenge. Tab tak main mukhya topics samjha {sakta|sakti} hoon.", doneSpeaking: "Bolna poora hua",
    streak: "Lagataar {count} din", startStreak: "Aaj practice karke streak shuru karein", week: "Pichhle 7 dinon ki practice",
    practice: {
      heading: "Practice", back: "Quizzes par wapas", failed: "Sawaal taiyaar nahi ho sake. Connection check karke phir koshish karein.", intro: "Na timer, na ranking. Har answer ke saath samajh bhi milegi.", topic: "Topic", mixed: "Sab kuch milakar", own: "Ya apna topic likhein", ownHint: "Jaise: Mahavir Swami aur kshama",
      few: "Notes mein ek topic par kam sawaal hain, isliye baaki sawaal doosre topics se honge.",
      count: "Sawaal", start: "Practice shuru karein", making: "Aapke sawaal taiyaar ho rahe hain...", next: "Agla sawaal", finish: "Mera score dekhein", score: "{total} mein se {correct} sahi",
      great: "Bahut sundar! Aapko yeh achhi tarah aata hai.", good: "Achha prayaas. Thodi aur practice karein, aa jayega.", keep: "Har sawaal kuch sikhata hai. Jab chahein phir koshish karein.",
      again: "Ek aur quiz", explain: "Aur samjhayein", explainPrompt: "Please ise detail mein samjhayein: {question}", right: "Sahi!", wrong: "Yeh sahi nahi hai.",
      aiMade: "AI ne yeh sawaal study notes se banaye hain. Kisi teacher ne inhe check nahi kiya hai.", noteMade: "Study notes ke sawaal",
    },
    suggest: { heading: "Sawaal suggest karein", intro: "Study notes se draft sawaal jodta hai. Publish karne se pehle har sawaal check karein.", topic: "Topic (optional)", add: "5 sawaal jodein", failed: "Sawaal nahi jud sake. Phir koshish karein." },
  },
};
