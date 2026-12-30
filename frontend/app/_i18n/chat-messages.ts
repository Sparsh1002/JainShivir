import type { Locale } from "./messages";

// "{his|hers}" holds the words of Sadhu ji and of Sadhvi ji. wordsOf (teacher.ts) picks one.
const en = {
  options: "Chat options", teacher: "Talk to", teachers: { sadhu: "Sadhu ji", sadhvi: "Sadhvi ji" }, now: "{Sadhu|Sadhvi} ji will answer from here on.", length: "Answers", short: "Short", detailed: "Detailed", memory: "What {Sadhu|Sadhvi} ji remembers", privacy: "Privacy",
  remove: "Delete chat", empty: "There is no chat to delete yet.",
  left: "AI answers left for now: {count}. The count starts again at {time}.",
  showAll: "Show all",
  first: {
    hello: "Jai Jinendra, {name}! Ask me anything about Jain dharma.", speak: "Type or speak, in your own language.", type: "Type your question in your own language.",
    honest: "I am an AI helper, not a real {Sadhu|Sadhvi}, and I can be wrong.",
    ai: "Your question goes to an outside AI service for the answer, without your name.", notes: "Your question is answered inside this app and is not saved.",
  },
  confirm: {
    title: "Delete this whole chat?", text: "This can’t be undone.", where: "The chat is only on this device. Our server does not keep it.",
    also: "Also delete what {Sadhu|Sadhvi} ji remembers", stays: "The topics we talked about and your name for the greeting stay, unless you tick this.",
    yes: "Delete chat", no: "Keep it", failed: "The chat is deleted, but what {Sadhu|Sadhvi} ji remembers could not be deleted. Check your connection and try again.", again: "Try again",
  },
  references: {
    title: "References", outside: "Opens another website: {title}", inApp: "Open in the library: {title}", open: "Open", opening: "Opening…",
    kinds: { verse: "Verse", link: "Website", book: "Book", video: "Video" },
    gone: "This could not be opened now. Check your connection, or look for it in the Library.", none: "I have no checked book, video, or link for this.",
  },
};

export type ChatMessages = typeof en;

export const chatMessages: Record<Locale, ChatMessages> = {
  en,
  hi: {
    options: "बातचीत के विकल्प", teacher: "किनसे पूछें", teachers: { sadhu: "साधु जी", sadhvi: "साध्वी जी" }, now: "अब आगे {साधु|साध्वी} जी उत्तर {देंगे|देंगी}।", length: "उत्तर", short: "छोटे", detailed: "विस्तार से", memory: "{साधु|साध्वी} जी को क्या याद है", privacy: "गोपनीयता",
    remove: "बातचीत मिटाएँ", empty: "अभी मिटाने के लिए कोई बातचीत नहीं है।",
    left: "अभी इतने AI उत्तर बाकी हैं: {count}। गिनती {time} पर फिर शुरू होगी।",
    showAll: "पूरा दिखाएँ",
    first: {
      hello: "जय जिनेन्द्र, {name}! जैन धर्म के बारे में जो भी मन में हो, पूछिए।", speak: "अपनी भाषा में लिखिए या बोलिए।", type: "अपना प्रश्न अपनी भाषा में लिखिए।",
      honest: "मैं एक AI {सहायक|सहायिका} हूँ, असली {साधु|साध्वी} नहीं। मुझसे भूल हो सकती है।",
      ai: "उत्तर के लिए आपका प्रश्न बाहर की एक AI सेवा को जाता है, आपके नाम के बिना।", notes: "आपके प्रश्न का उत्तर इसी ऐप में मिलता है और प्रश्न सहेजा नहीं जाता।",
    },
    confirm: {
      title: "यह पूरी बातचीत मिटाएँ?", text: "इसे वापस नहीं लाया जा सकता।", where: "बातचीत केवल इसी डिवाइस पर है। हमारा सर्वर इसे नहीं रखता।",
      also: "{साधु|साध्वी} जी को जो याद है, वह भी मिटाएँ", stays: "जिन विषयों पर बात हुई और अभिवादन का आपका नाम बने रहेंगे, जब तक आप इसे न चुनें।",
      yes: "बातचीत मिटाएँ", no: "रहने दें", failed: "बातचीत मिट गई, पर {साधु|साध्वी} जी को जो याद है वह नहीं मिट सका। इंटरनेट देखकर फिर कोशिश करें।", again: "फिर कोशिश करें",
    },
    references: {
      title: "संदर्भ", outside: "दूसरी वेबसाइट खुलेगी: {title}", inApp: "पुस्तकालय में खोलें: {title}", open: "खोलें", opening: "खुल रहा है…",
      kinds: { verse: "गाथा", link: "वेबसाइट", book: "पुस्तक", video: "वीडियो" },
      gone: "यह अभी नहीं खुल सका। इंटरनेट देखें या इसे पुस्तकालय में ढूँढें।", none: "इस पर मेरे पास कोई जाँची हुई पुस्तक, वीडियो या लिंक नहीं है।",
    },
  },
  hinglish: {
    options: "Chat ke options", teacher: "Kinse poochein", teachers: { sadhu: "Sadhu ji", sadhvi: "Sadhvi ji" }, now: "Ab aage {Sadhu|Sadhvi} ji jawaab {denge|dengi}.", length: "Answers", short: "Chhote", detailed: "Detail mein", memory: "{Sadhu|Sadhvi} ji ko kya yaad hai", privacy: "Privacy",
    remove: "Chat delete karein", empty: "Abhi delete karne ke liye koi chat nahi hai.",
    left: "Abhi itne AI answers baaki hain: {count}. Ginti {time} par phir shuru hogi.",
    showAll: "Poora dikhayein",
    first: {
      hello: "Jai Jinendra, {name}! Jain dharm ke baare mein jo bhi mann mein ho, poochiye.", speak: "Apni bhasha mein likhiye ya boliye.", type: "Apna sawaal apni bhasha mein likhiye.",
      honest: "Main ek AI helper hoon, asli {Sadhu|Sadhvi} nahi. Mujhse galti ho sakti hai.",
      ai: "Answer ke liye aapka sawaal bahar ki ek AI service ko jaata hai, aapke naam ke bina.", notes: "Aapke sawaal ka jawaab isi app mein milta hai aur sawaal save nahi hota.",
    },
    confirm: {
      title: "Yeh poori chat delete karein?", text: "Ise wapas nahi laya ja sakta.", where: "Chat sirf isi device par hai. Hamara server ise nahi rakhta.",
      also: "{Sadhu|Sadhvi} ji ko jo yaad hai, woh bhi delete karein", stays: "Jin topics par baat hui aur abhivadan ka aapka naam bane rahenge, jab tak aap ise na chunein.",
      yes: "Chat delete karein", no: "Rehne dein", failed: "Chat delete ho gayi, par {Sadhu|Sadhvi} ji ko jo yaad hai woh delete nahi ho saka. Internet dekhkar phir koshish karein.", again: "Phir koshish karein",
    },
    references: {
      title: "References", outside: "Doosri website khulegi: {title}", inApp: "Library mein kholein: {title}", open: "Kholein", opening: "Khul raha hai…",
      kinds: { verse: "Gatha", link: "Website", book: "Book", video: "Video" },
      gone: "Yeh abhi nahi khul saka. Internet dekhein ya ise Library mein dhoondhein.", none: "Is par mere paas koi jaanchi hui book, video ya link nahi hai.",
    },
  },
};
