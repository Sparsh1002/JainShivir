export type Locale = "en" | "hi" | "hinglish";
type Text = Record<Locale, string>;
export type Note = {
  id: string; title: Text; text: Text; keywords: string[]; source: keyof typeof sources;
  question: { prompt: Text; options: Record<Locale, string[]>; correct: number };
};

// JAINA textbooks, and Shwetambar texts published online.
export const sources = {
  essentials: { title: "JAINA, Jainism (JES 901)", url: "https://jcgb.org/wp-content/uploads/2025/04/JES901E7_Jainism_2009_03_01_Final-2.pdf" },
  basics: { title: "JAINA, Basics of Jainism (JES 102)", url: "https://jcgb.org/wp-content/uploads/2025/09/jes102_basics_of_jainism_000103_data.pdf" },
  firstStep: { title: "JAINA, First Step of Jainism (JES 203)", url: "https://jsmw.org/wp-content/uploads/2015/11/JES203_First_Step_of_Jainism_E3_20050429_000125_std.pdf" },
  dashvaikalik: { title: "दशवैकालिक सूत्र (स्थानकवासी)", url: "https://jainqq.org/booktext/Agam_29_Mool_02_Dasvaikalik_Sutra_Stahanakvasi/003465" },
  tattva: { title: "नव तत्त्व, Siddhachakra Tirth", url: "https://siddhachakratirth.com/nav-tatva" },
  jivaAjiva: { title: "जीव-अजीव (25 बोल), Jain Quantum", url: "https://jainqq.org/pagetext/Jiva_Ajiva/003096/141" },
  agam: { title: "आगमों की संख्या, जैन सिद्धांत", url: "https://janchaupal.com/blog/%E0%A4%86%E0%A4%97%E0%A4%AE%E0%A5%8B-%E0%A4%95%E0%A5%80-%E0%A4%B8%E0%A4%82%E0%A4%96%E0%A5%8D%E0%A4%AF%E0%A4%BE" },
};

/**
 * Short welcome-chip list for the empty chat. Full `notes` stay available for AI, memory lotus, and practice;
 * only these ids appear as starting topic chips so the first screen stays calm.
 */
export const welcomeTopicIds = [
  "navkar", "ahimsa", "mahavir", "vows", "karma", "samayik",
] as const;

const welcomeSet = new Set<string>(welcomeTopicIds);

export const isWelcomeTopic = (id: string) => welcomeSet.has(id);

// Written from the sources above. A qualified person still has to approve the wording before families rely on it.
export const notes: Note[] = [
  {
    id: "navkar", source: "firstStep", keywords: ["navkar", "navakar", "namokar", "namaskar", "mantra", "paramesthi", "arihant", "siddha", "acharya", "upadhyay", "नवकार", "णमोकार", "नमस्कार", "मंत्र", "परमेष्ठी", "अरिहंत", "सिद्ध", "आचार्य", "उपाध्याय"],
    title: { en: "Navkar Mantra", hi: "नवकार मंत्र", hinglish: "Navkar Mantra" },
    text: {
      en: "The Navkar Mantra is the most important Jain prayer. It bows to five worthy beings: Arihants, Siddhas, Acharyas, Upadhyays, and all Sadhus and Sadhvis. Together they are called the Panch Parmeshthi. It honours their virtues, not one named person.",
      hi: "नवकार मंत्र जैन धर्म की सबसे प्रमुख प्रार्थना है। इसमें अरिहंत, सिद्ध, आचार्य, उपाध्याय और सभी साधु-साध्वियों को नमन किया जाता है। इन्हें पंच परमेष्ठी कहते हैं। इसमें किसी एक व्यक्ति के नाम को नहीं, उनके गुणों को वंदन है।",
      hinglish: "Navkar Mantra Jain dharm ki sabse pramukh prarthana hai. Isme Arihant, Siddha, Acharya, Upadhyay aur sabhi Sadhu-Sadhvi ko naman kiya jaata hai. Inhe Panch Parmeshthi kehte hain. Isme kisi ek naam ko nahi, unke gunon ko vandan hai.",
    },
    question: {
      prompt: { en: "How many kinds of worthy beings does the Navkar Mantra bow to?", hi: "नवकार मंत्र में कितने परमेष्ठियों को नमन किया जाता है?", hinglish: "Navkar Mantra mein kitne Parmeshthi ko naman kiya jaata hai?" },
      options: { en: ["3", "5", "9", "24"], hi: ["3", "5", "9", "24"], hinglish: ["3", "5", "9", "24"] }, correct: 1,
    },
  },
  {
    id: "tirthankar", source: "firstStep", keywords: ["tirthankar", "tirthankara", "rishabh", "rushabh", "adinath", "jina", "तीर्थंकर", "ऋषभ", "आदिनाथ", "जिन"],
    title: { en: "The 24 Tirthankars", hi: "24 तीर्थंकर", hinglish: "24 Tirthankar" },
    text: {
      en: "A Tirthankar is an Arihant who re-establishes the Jain order. In each half cycle of time, 24 souls become Tirthankars. In our period the first was Rishabhdev, also called Adinath, and the twenty-fourth was Mahavir Swami.",
      hi: "तीर्थंकर वे अरिहंत हैं जो जैन संघ की फिर से स्थापना करते हैं। काल के हर आधे चक्र में 24 तीर्थंकर होते हैं। हमारे काल में पहले तीर्थंकर ऋषभदेव थे, जिन्हें आदिनाथ भी कहते हैं, और चौबीसवें महावीर स्वामी थे।",
      hinglish: "Tirthankar woh Arihant hain jo Jain sangh ki phir se sthapna karte hain. Kaal ke har aadhe chakra mein 24 Tirthankar hote hain. Hamare kaal mein pehle Rishabhdev the, jinhe Adinath bhi kehte hain, aur chaubisve Mahavir Swami the.",
    },
    question: {
      prompt: { en: "Who was the first Tirthankar of our period?", hi: "हमारे काल के पहले तीर्थंकर कौन थे?", hinglish: "Hamare kaal ke pehle Tirthankar kaun the?" },
      options: { en: ["Mahavir Swami", "Parshvanath", "Rishabhdev", "Shantinath"], hi: ["महावीर स्वामी", "पार्श्वनाथ", "ऋषभदेव", "शांतिनाथ"], hinglish: ["Mahavir Swami", "Parshvanath", "Rishabhdev", "Shantinath"] }, correct: 2,
    },
  },
  {
    id: "mahavir", source: "firstStep", keywords: ["mahavir", "mahaveer", "mahavira", "vardhaman", "jayanti", "kalyanak", "महावीर", "वर्धमान", "जयंती", "कल्याणक"],
    title: { en: "Mahavir Swami", hi: "महावीर स्वामी", hinglish: "Mahavir Swami" },
    text: {
      en: "Mahavir Swami is the twenty-fourth and last Tirthankar of our period. The textbook gives his life as 599 BC to 527 BC. His birth is celebrated as Mahavir Janma Kalyanak on the 13th day of the bright half of Chaitra, in March or April.",
      hi: "महावीर स्वामी हमारे काल के चौबीसवें और अंतिम तीर्थंकर हैं। पाठ्यपुस्तक में उनका समय 599 से 527 ईसा पूर्व बताया गया है। उनका जन्म कल्याणक चैत्र शुक्ल त्रयोदशी को, मार्च या अप्रैल में मनाया जाता है।",
      hinglish: "Mahavir Swami hamare kaal ke chaubisve aur antim Tirthankar hain. Textbook mein unka samay 599 BC se 527 BC bataya gaya hai. Unka Janma Kalyanak Chaitra Shukla Trayodashi ko, March ya April mein manaya jaata hai.",
    },
    question: {
      prompt: { en: "Which Tirthankar of our period is Mahavir Swami?", hi: "महावीर स्वामी हमारे काल के कौन-से तीर्थंकर हैं?", hinglish: "Mahavir Swami hamare kaal ke kaunse Tirthankar hain?" },
      options: { en: ["1st", "16th", "23rd", "24th"], hi: ["पहले", "सोलहवें", "तेईसवें", "चौबीसवें"], hinglish: ["Pehle", "Solahve", "Teisve", "Chaubisve"] }, correct: 3,
    },
  },
  {
    id: "vows", source: "essentials", keywords: ["vow", "vrat", "mahavrat", "anuvrat", "satya", "asteya", "achaurya", "brahmacharya", "aparigraha", "व्रत", "महाव्रत", "अणुव्रत", "सत्य", "अचौर्य", "अस्तेय", "ब्रह्मचर्य", "अपरिग्रह"],
    title: { en: "The five vows", hi: "पाँच व्रत", hinglish: "Paanch vrat" },
    text: {
      en: "The five vows are Ahimsa (non-violence), Satya (truthfulness), Asteya (non-stealing), Brahmacharya (chastity), and Aparigraha (non-possession). Monks and nuns keep them fully as Mahavrats. Lay people keep them to a limited extent as Anuvrats.",
      hi: "पाँच व्रत हैं: अहिंसा, सत्य, अचौर्य, ब्रह्मचर्य और अपरिग्रह। साधु-साध्वी इन्हें पूर्ण रूप से महाव्रत के रूप में पालते हैं। गृहस्थ इन्हें सीमित रूप में अणुव्रत के रूप में पालते हैं।",
      hinglish: "Paanch vrat hain: Ahimsa, Satya, Asteya, Brahmacharya aur Aparigraha. Sadhu-Sadhvi inhe poori tarah Mahavrat ke roop mein paalte hain. Grihasth inhe seemit roop mein Anuvrat ke roop mein paalte hain.",
    },
    question: {
      prompt: { en: "Which vow is about not clinging to possessions?", hi: "वस्तुओं का मोह न रखने का व्रत कौन-सा है?", hinglish: "Cheezon ka moh na rakhne ka vrat kaunsa hai?" },
      options: { en: ["Aparigraha", "Satya", "Asteya", "Brahmacharya"], hi: ["अपरिग्रह", "सत्य", "अचौर्य", "ब्रह्मचर्य"], hinglish: ["Aparigraha", "Satya", "Asteya", "Brahmacharya"] }, correct: 0,
    },
  },
  {
    id: "ahimsa", source: "essentials", keywords: ["ahimsa", "ahinsa", "nonviolence", "non-violence", "violence", "himsa", "compassion", "अहिंसा", "हिंसा", "करुणा", "जीवदया"],
    title: { en: "Ahimsa", hi: "अहिंसा", hinglish: "Ahimsa" },
    text: {
      en: "Ahimsa means not causing harm to any living being. It applies to thoughts and words as well as actions. Jain teaching treats it as the supreme principle: Ahimsa Parmo Dharma.",
      hi: "अहिंसा का अर्थ है किसी भी जीव को कष्ट न देना। यह केवल काया से नहीं, मन और वचन से भी है। जैन धर्म इसे सर्वोच्च सिद्धांत मानता है: अहिंसा परमो धर्मः।",
      hinglish: "Ahimsa ka arth hai kisi bhi jeev ko kasht na dena. Yeh sirf kaya se nahi, mann aur vachan se bhi hai. Jain dharm ise sarvochch siddhant maanta hai: Ahimsa Parmo Dharma.",
    },
    question: {
      prompt: { en: "Where does Ahimsa apply?", hi: "अहिंसा का पालन कहाँ होता है?", hinglish: "Ahimsa ka paalan kahan hota hai?" },
      options: {
        en: ["Only in actions", "Only in words", "In thought, word, and action", "Only during festivals"],
        hi: ["केवल काया से", "केवल वचन से", "मन, वचन और काया से", "केवल पर्व के दिन"],
        hinglish: ["Sirf kaya se", "Sirf vachan se", "Mann, vachan aur kaya se", "Sirf parv ke din"],
      }, correct: 2,
    },
  },
  {
    id: "anekantavada", source: "essentials", keywords: ["anekant", "anekantavada", "anekantvad", "syadvad", "syadvada", "viewpoint", "अनेकांत", "स्याद्वाद", "दृष्टिकोण"],
    title: { en: "Anekantavada", hi: "अनेकांतवाद", hinglish: "Anekantvad" },
    text: {
      en: "Anekantavada is the teaching that truth has many sides. What is true from one viewpoint can be open to question from another, so we listen to other sincere viewpoints. Syadvada is the related way of speaking about truth from a particular viewpoint.",
      hi: "अनेकांतवाद सिखाता है कि सत्य के अनेक पक्ष होते हैं। एक दृष्टि से जो सही है, उस पर दूसरी दृष्टि से प्रश्न हो सकता है, इसलिए हम दूसरों की सच्ची बात भी सुनते हैं। स्याद्वाद किसी एक दृष्टि से सत्य कहने का तरीका है।",
      hinglish: "Anekantvad sikhata hai ki satya ke anek pehlu hote hain. Ek drishti se jo sahi hai, us par doosri drishti se sawaal ho sakta hai, isliye hum doosron ki sachchi baat bhi sunte hain. Syadvad kisi ek drishti se satya kehne ka tareeka hai.",
    },
    question: {
      prompt: { en: "What does Anekantavada teach?", hi: "अनेकांतवाद क्या सिखाता है?", hinglish: "Anekantvad kya sikhata hai?" },
      options: {
        en: ["Truth has many sides", "Only one view is ever right", "Truth does not exist", "Never ask questions"],
        hi: ["सत्य के अनेक पक्ष हैं", "केवल एक ही दृष्टि सही है", "सत्य होता ही नहीं", "कभी प्रश्न न पूछें"],
        hinglish: ["Satya ke anek pehlu hain", "Sirf ek hi drishti sahi hai", "Satya hota hi nahi", "Kabhi sawaal na poochein"],
      }, correct: 0,
    },
  },
  {
    id: "jewels", source: "essentials", keywords: ["jewel", "ratnatraya", "ratna", "right faith", "right knowledge", "right conduct", "moksha", "liberation", "samyak", "रत्नत्रय", "सम्यक", "मोक्ष", "दर्शन", "चारित्र"],
    title: { en: "The three jewels", hi: "रत्नत्रय", hinglish: "Ratnatraya" },
    text: {
      en: "The path of liberation is the unity of Right Faith, Right Knowledge, and Right Conduct. They are called the three jewels, and they work together. Knowledge without right conduct is not enough.",
      hi: "मोक्ष का मार्ग सम्यक दर्शन, सम्यक ज्ञान और सम्यक चारित्र की एकता है। इन्हें रत्नत्रय कहते हैं और ये साथ-साथ चलते हैं। चारित्र के बिना केवल ज्ञान पर्याप्त नहीं है।",
      hinglish: "Moksha ka marg Samyak Darshan, Samyak Gyan aur Samyak Charitra ki ekta hai. Inhe Ratnatraya kehte hain aur yeh saath chalte hain. Charitra ke bina sirf gyan kaafi nahi hai.",
    },
    question: {
      prompt: { en: "Right Faith, Right Knowledge, and which third jewel?", hi: "सम्यक दर्शन, सम्यक ज्ञान और तीसरा रत्न कौन-सा है?", hinglish: "Samyak Darshan, Samyak Gyan aur teesra ratna kaunsa hai?" },
      options: { en: ["Right Wealth", "Right Conduct", "Right Speech", "Right Place"], hi: ["सम्यक धन", "सम्यक चारित्र", "सम्यक वाणी", "सम्यक स्थान"], hinglish: ["Samyak Dhan", "Samyak Charitra", "Samyak Vaani", "Samyak Sthaan"] }, correct: 1,
    },
  },
  {
    id: "karma", source: "firstStep", keywords: ["karma", "karm", "kashay", "kashaya", "anger", "ego", "deceit", "greed", "krodh", "कर्म", "कषाय", "क्रोध", "मान", "माया", "लोभ"],
    title: { en: "Karma", hi: "कर्म", hinglish: "Karma" },
    text: {
      en: "Karma works by cause and effect: our thoughts, words, and actions all have consequences. Four passions called Kashay, which are anger, ego, deceit, and greed, bind karma to the soul.",
      hi: "कर्म कारण और फल के नियम से चलता है: हमारे मन, वचन और काया, तीनों का फल होता है। क्रोध, मान, माया और लोभ, ये चार कषाय कर्म को आत्मा से बाँधते हैं।",
      hinglish: "Karma kaaran aur phal ke niyam se chalta hai: hamare mann, vachan aur kaya, teeno ka phal hota hai. Krodh, maan, maya aur lobh, yeh chaar kashay karma ko aatma se baandhte hain.",
    },
    question: {
      prompt: { en: "What binds karma to the soul?", hi: "कर्म को आत्मा से कौन बाँधता है?", hinglish: "Karma ko aatma se kaun baandhta hai?" },
      options: {
        en: ["The stars", "Good luck", "Forgiveness", "Anger, ego, deceit, and greed"],
        hi: ["तारे", "भाग्य", "क्षमा", "क्रोध, मान, माया और लोभ"],
        hinglish: ["Taare", "Kismat", "Kshama", "Krodh, maan, maya aur lobh"],
      }, correct: 3,
    },
  },
  {
    id: "samayik", source: "essentials", keywords: ["samayik", "samayika", "equanimity", "48", "meditation", "dhyan", "सामायिक", "समता", "ध्यान"],
    title: { en: "Samayik", hi: "सामायिक", hinglish: "Samayik" },
    text: {
      en: "Samayik means staying calm and undisturbed in equanimity, with a vow of non-violence, for 48 minutes. It is one of the six essential daily observances. You can time one from the Home screen.",
      hi: "सामायिक का अर्थ है अहिंसा के संकल्प के साथ 48 मिनट समता में शांत रहना। यह छह दैनिक आवश्यक क्रियाओं में से एक है। मुख्य पृष्ठ पर इसका टाइमर है।",
      hinglish: "Samayik ka arth hai ahimsa ke sankalp ke saath 48 minute samta mein shaant rehna. Yeh chhah daily aavashyak kriyaon mein se ek hai. Home screen par iska timer hai.",
    },
    question: {
      prompt: { en: "How long is one Samayik?", hi: "एक सामायिक कितने समय की होती है?", hinglish: "Ek Samayik kitne samay ki hoti hai?" },
      options: { en: ["24 minutes", "36 minutes", "48 minutes", "60 minutes"], hi: ["24 मिनट", "36 मिनट", "48 मिनट", "60 मिनट"], hinglish: ["24 minute", "36 minute", "48 minute", "60 minute"] }, correct: 2,
    },
  },
  {
    id: "pratikraman", source: "essentials", keywords: ["pratikraman", "repent", "samvatsari", "dukkadam", "forgive", "forgiveness", "kshama", "प्रतिक्रमण", "संवत्सरी", "दुक्कड", "क्षमा"],
    title: { en: "Pratikraman and forgiveness", hi: "प्रतिक्रमण और क्षमा", hinglish: "Pratikraman aur kshama" },
    text: {
      en: "Pratikraman means to repent and reflect on past wrong thoughts, words, and deeds. Michchhami Dukkadam is the greeting that asks for forgiveness. Ideally we ask as soon as we realise a mistake.",
      hi: "प्रतिक्रमण का अर्थ है मन, वचन और काया से हुई भूलों पर विचार और पश्चाताप करना। मिच्छामि दुक्कडम् कहकर क्षमा माँगी जाती है। अच्छा यह है कि भूल का पता चलते ही क्षमा माँग लें।",
      hinglish: "Pratikraman ka arth hai mann, vachan aur kaya se hui bhoolon par vichaar aur pashchatap karna. Michchhami Dukkadam kehkar kshama maangi jaati hai. Achha yeh hai ki bhool pata chalte hi kshama maang lein.",
    },
    question: {
      prompt: { en: "What do we do in Pratikraman?", hi: "प्रतिक्रमण में हम क्या करते हैं?", hinglish: "Pratikraman mein hum kya karte hain?" },
      options: {
        en: ["Plan a trip", "Reflect on and repent for our wrongs", "Light fireworks", "Count our wealth"],
        hi: ["यात्रा की योजना", "अपनी भूलों पर विचार और पश्चाताप", "पटाखे जलाना", "धन गिनना"],
        hinglish: ["Trip plan karna", "Apni bhoolon par vichaar aur pashchatap", "Patakhe jalana", "Paisa ginna"],
      }, correct: 1,
    },
  },
  {
    id: "paryushan", source: "firstStep", keywords: ["paryushan", "paryushana", "samvatsari", "kalpa sutra", "festival", "पर्युषण", "संवत्सरी", "कल्पसूत्र", "पर्व"],
    title: { en: "Paryushan Mahaparva", hi: "पर्युषण महापर्व", hinglish: "Paryushan Mahaparva" },
    text: {
      en: "Paryushan is a festival of forgiveness and atonement in August or September. The word means staying close to your soul. Shwetambar Jains observe it for eight days with Samayik, Pratikraman, fasting, and the reading of the scriptures. The last day is Samvatsari, when we ask every living being for forgiveness.",
      hi: "पर्युषण क्षमा और आत्मशुद्धि का पर्व है, जो अगस्त या सितंबर में आता है। इसका अर्थ है अपनी आत्मा के निकट रहना। श्वेतांबर जैन आठ दिन सामायिक, प्रतिक्रमण, तप और शास्त्र-वाचन के साथ इसकी आराधना करते हैं। अंतिम दिन संवत्सरी है, जब हम सभी जीवों से क्षमा माँगते हैं।",
      hinglish: "Paryushan kshama aur aatmashuddhi ka parv hai, jo August ya September mein aata hai. Iska arth hai apni aatma ke paas rehna. Shwetambar Jain aath din Samayik, Pratikraman, tap aur shastra-vaachan ke saath iski aaradhana karte hain. Antim din Samvatsari hai, jab hum sabhi jeevon se kshama maangte hain.",
    },
    question: {
      prompt: { en: "For how many days do Shwetambar Jains celebrate Paryushan?", hi: "श्वेतांबर जैन पर्युषण कितने दिन मनाते हैं?", hinglish: "Shwetambar Jain Paryushan kitne din manate hain?" },
      options: { en: ["3", "5", "8", "15"], hi: ["3", "5", "8", "15"], hinglish: ["3", "5", "8", "15"] }, correct: 2,
    },
  },
  {
    id: "diwali", source: "basics", keywords: ["diwali", "deepavali", "deepawali", "nirvana", "nirvan", "gautam", "new year", "दिवाली", "दीपावली", "निर्वाण", "गौतम"],
    title: { en: "Diwali for Jains", hi: "जैन दीपावली", hinglish: "Jain Diwali" },
    text: {
      en: "Jains celebrate Diwali because it marks the day Mahavir Swami attained liberation. The next day is the Jain New Year, when his first disciple Gautam Swami attained Keval Gyan. The textbook asks us to avoid fireworks because they kill insects.",
      hi: "जैन दीपावली इसलिए मनाते हैं क्योंकि इस दिन महावीर स्वामी को निर्वाण प्राप्त हुआ। अगले दिन जैन नववर्ष है, जब उनके पहले शिष्य गौतम स्वामी को केवलज्ञान हुआ। पाठ्यपुस्तक पटाखों से बचने को कहती है क्योंकि उनसे छोटे जीव मरते हैं।",
      hinglish: "Jain Diwali isliye manate hain kyunki is din Mahavir Swami ko nirvana prapt hua. Agle din Jain New Year hai, jab unke pehle shishya Gautam Swami ko Keval Gyan hua. Textbook patakhon se bachne ko kehti hai kyunki unse chhote jeev marte hain.",
    },
    question: {
      prompt: { en: "What does Diwali mark for Jains?", hi: "जैन दीपावली किस कारण मनाते हैं?", hinglish: "Jain Diwali kis kaaran manate hain?" },
      options: {
        en: ["Mahavir Swami's birth", "Mahavir Swami's liberation", "The start of Paryushan", "The harvest"],
        hi: ["महावीर स्वामी का जन्म", "महावीर स्वामी का निर्वाण", "पर्युषण का आरंभ", "फसल"],
        hinglish: ["Mahavir Swami ka janm", "Mahavir Swami ka nirvana", "Paryushan ki shuruaat", "Fasal"],
      }, correct: 1,
    },
  },
  {
    id: "greeting", source: "essentials", keywords: ["jai jinendra", "jinendra", "greeting", "greet", "hello", "जय जिनेन्द्र", "जय जिनेंद्र", "अभिवादन"],
    title: { en: "Jai Jinendra", hi: "जय जिनेन्द्र", hinglish: "Jai Jinendra" },
    text: {
      en: "Jai Jinendra is the usual greeting between Jains. It means honour to the Supreme Jina, the Tirthankar. A Jina is one who has conquered inner enemies such as anger, ego, deceit, and greed.",
      hi: "जय जिनेन्द्र जैनों का सामान्य अभिवादन है। इसका अर्थ है सर्वोच्च जिन, यानी तीर्थंकर की जय। जिन वे हैं जिन्होंने क्रोध, मान, माया और लोभ जैसे भीतरी शत्रुओं को जीत लिया।",
      hinglish: "Jai Jinendra Jainon ka aam abhivadan hai. Iska arth hai Supreme Jina, yaani Tirthankar ki jai. Jina woh hain jinhone krodh, maan, maya aur lobh jaise andar ke shatruon ko jeet liya.",
    },
    question: {
      prompt: { en: "Whom does a Jina conquer?", hi: "जिन किन पर विजय पाते हैं?", hinglish: "Jina kin par vijay paate hain?" },
      options: { en: ["Neighbouring kings", "Inner enemies", "Wild animals", "Other religions"], hi: ["पड़ोसी राजाओं पर", "भीतरी शत्रुओं पर", "जंगली जानवरों पर", "अन्य धर्मों पर"], hinglish: ["Padosi raajaon par", "Andar ke shatruon par", "Jungli jaanwaron par", "Doosre dharmon par"] }, correct: 1,
    },
  },
  {
    id: "parasparopagraho", source: "firstStep", keywords: ["parasparopagraho", "jivanam", "interdependent", "emblem", "nature", "environment", "परस्परोपग्रहो", "जीवानाम", "पर्यावरण", "प्रकृति"],
    title: { en: "Parasparopagraho Jivanam", hi: "परस्परोपग्रहो जीवानाम्", hinglish: "Parasparopagraho Jivanam" },
    text: {
      en: "This Jain aphorism means that all life forms depend on one another. Mahavir Swami taught that someone who disregards earth, air, fire, water, and plants disregards their own existence. Caring for nature is part of living this.",
      hi: "इस जैन सूत्र का अर्थ है कि सभी जीव एक-दूसरे पर आश्रित हैं। महावीर स्वामी ने सिखाया कि जो पृथ्वी, वायु, अग्नि, जल और वनस्पति की उपेक्षा करता है, वह अपने ही अस्तित्व की उपेक्षा करता है। प्रकृति की देखभाल इसी का पालन है।",
      hinglish: "Is Jain sutra ka arth hai ki sabhi jeev ek doosre par aashrit hain. Mahavir Swami ne sikhaya ki jo prithvi, vayu, agni, jal aur vanaspati ki upeksha karta hai, woh apne hi astitva ki upeksha karta hai. Prakriti ki dekhbhaal isi ka paalan hai.",
    },
    question: {
      prompt: { en: "What does Parasparopagraho Jivanam mean?", hi: "परस्परोपग्रहो जीवानाम् का अर्थ क्या है?", hinglish: "Parasparopagraho Jivanam ka arth kya hai?" },
      options: {
        en: ["The strong survive", "Live alone", "All lives depend on one another", "Speak less"],
        hi: ["बलवान ही बचता है", "अकेले रहें", "सभी जीव एक-दूसरे पर आश्रित हैं", "कम बोलें"],
        hinglish: ["Balwaan hi bachta hai", "Akele rahein", "Sabhi jeev ek doosre par aashrit hain", "Kam bolein"],
      }, correct: 2,
    },
  },
  {
    id: "swastika", source: "firstStep", keywords: ["swastika", "swastik", "sathiya", "symbol", "gati", "स्वस्तिक", "साथिया", "प्रतीक", "गति"],
    title: { en: "The Swastika (Sathiya)", hi: "स्वस्तिक (साथिया)", hinglish: "Swastik (Sathiya)" },
    text: {
      en: "The word Swastika means well-being. In Jainism its four arms show the four states of existence of worldly souls: human beings, heavenly beings, hellish beings, and animals and plants. Jains believe liberation is possible only from a human birth.",
      hi: "स्वस्तिक का अर्थ है कल्याण। जैन धर्म में इसकी चार भुजाएँ संसारी जीवों की चार गतियाँ दिखाती हैं: मनुष्य, देव, नारकी और तिर्यंच। जैन मान्यता है कि मोक्ष केवल मनुष्य जन्म से संभव है।",
      hinglish: "Swastik ka arth hai kalyan. Jain dharm mein iski chaar bhujayein sansaari jeevon ki chaar gatiyan dikhati hain: manushya, dev, naarki aur tiryanch. Jain maanyata hai ki moksha sirf manushya janm se sambhav hai.",
    },
    question: {
      prompt: { en: "What do the four arms of the Jain Swastika show?", hi: "जैन स्वस्तिक की चार भुजाएँ क्या दिखाती हैं?", hinglish: "Jain Swastik ki chaar bhujayein kya dikhati hain?" },
      options: { en: ["Four seasons", "Four directions", "Four rivers", "Four states of existence"], hi: ["चार ऋतुएँ", "चार दिशाएँ", "चार नदियाँ", "चार गतियाँ"], hinglish: ["Chaar mausam", "Chaar dishayein", "Chaar nadiyan", "Chaar gatiyan"] }, correct: 3,
    },
  },
  {
    id: "sangh", source: "essentials", keywords: ["sangh", "sangha", "chaturvidh", "sadhu", "sadhvi", "shravak", "shravika", "monk", "nun", "संघ", "चतुर्विध", "साधु", "साध्वी", "श्रावक", "श्राविका"],
    title: { en: "The fourfold Sangh", hi: "चतुर्विध संघ", hinglish: "Chaturvidh Sangh" },
    text: {
      en: "Mahavir Swami organised his followers into a fourfold order: monks (Sadhus), nuns (Sadhvis), laymen (Shravaks), and laywomen (Shravikas). This is called the Jain Chaturvidh Sangh.",
      hi: "महावीर स्वामी ने अनुयायियों को चार भागों में संगठित किया: साधु, साध्वी, श्रावक और श्राविका। इसे जैन चतुर्विध संघ कहते हैं।",
      hinglish: "Mahavir Swami ne anuyayiyon ko chaar bhaagon mein sangathit kiya: Sadhu, Sadhvi, Shravak aur Shravika. Ise Jain Chaturvidh Sangh kehte hain.",
    },
    question: {
      prompt: { en: "What is a laywoman in the Jain Sangh called?", hi: "जैन संघ में गृहस्थ महिला को क्या कहते हैं?", hinglish: "Jain Sangh mein grihasth mahila ko kya kehte hain?" },
      options: { en: ["Sadhvi", "Shravika", "Acharya", "Shravak"], hi: ["साध्वी", "श्राविका", "आचार्य", "श्रावक"], hinglish: ["Sadhvi", "Shravika", "Acharya", "Shravak"] }, correct: 1,
    },
  },
  {
    id: "senses", source: "firstStep", keywords: ["sense", "living being", "jiva", "ajiva", "jeev", "indriya", "indriyan", "plants", "vegetarian", "इंद्रिय", "इन्द्रिय", "जीव", "अजीव", "शाकाहार"],
    title: { en: "Living beings and senses", hi: "जीव और इंद्रियाँ", hinglish: "Jeev aur indriyan" },
    text: {
      en: "Worldly living beings have from one to five senses: touch, taste, smell, sight, and hearing. Plants, water, fire, earth, and air have one. Some harm is unavoidable in finding food, so Jains try to keep it as small as possible.",
      hi: "संसारी जीवों में एक से पाँच इंद्रियाँ होती हैं: स्पर्श, रस, गंध, दृष्टि और श्रवण। वनस्पति, जल, अग्नि, पृथ्वी और वायु के जीव एक इंद्रिय वाले हैं। भोजन में कुछ हिंसा टाली नहीं जा सकती, इसलिए जैन उसे कम से कम रखने का प्रयास करते हैं।",
      hinglish: "Sansaari jeevon mein ek se paanch indriyan hoti hain: sparsh, ras, gandh, drishti aur shravan. Vanaspati, jal, agni, prithvi aur vayu ke jeev ek indriya wale hain. Bhojan mein kuch hinsa taali nahi ja sakti, isliye Jain use kam se kam rakhne ki koshish karte hain.",
    },
    question: {
      prompt: { en: "How many senses do plants have in Jain teaching?", hi: "जैन धर्म के अनुसार वनस्पति में कितनी इंद्रियाँ होती हैं?", hinglish: "Jain dharm ke anusaar vanaspati mein kitni indriyan hoti hain?" },
      options: { en: ["One", "Two", "Three", "Five"], hi: ["एक", "दो", "तीन", "पाँच"], hinglish: ["Ek", "Do", "Teen", "Paanch"] }, correct: 0,
    },
  },
  {
    id: "tattva", source: "tattva", keywords: ["tattva", "tatva", "nav tattva", "nine tattvas", "ashrav", "asrava", "samvar", "nirjara", "bandh", "punya", "paap", "तत्त्व", "तत्व", "नव तत्त्व", "आश्रव", "संवर", "निर्जरा", "बंध", "पुण्य", "पाप"],
    title: { en: "The nine Tattvas", hi: "नव तत्त्व", hinglish: "Nav Tattva" },
    text: {
      en: "The nine Tattvas explain the soul's whole journey: Jiva, Ajiva, Punya, Paap, Ashrav, Samvar, Nirjara, Bandh, and Moksha. Ashrav is the inflow of karma, and Samvar stops it. Nirjara sheds old karma, and Moksha is complete freedom from karma.",
      hi: "नव तत्त्व आत्मा की पूरी यात्रा समझाते हैं: जीव, अजीव, पुण्य, पाप, आश्रव, संवर, निर्जरा, बंध और मोक्ष। आश्रव से कर्म आते हैं और संवर से रुकते हैं। निर्जरा से पुराने कर्म झड़ते हैं, और सभी कर्मों से मुक्ति ही मोक्ष है।",
      hinglish: "Nav Tattva aatma ki poori yatra samjhate hain: Jeev, Ajeev, Punya, Paap, Ashrav, Samvar, Nirjara, Bandh aur Moksha. Ashrav se karma aate hain aur Samvar se rukte hain. Nirjara se purane karma jhadte hain, aur sabhi karmon se mukti hi Moksha hai.",
    },
    question: {
      prompt: { en: "Which Tattva stops new karma?", hi: "नए कर्मों का आना किस तत्त्व से रुकता है?", hinglish: "Naye karmon ka aana kis tattva se rukta hai?" },
      options: { en: ["Ashrav", "Bandh", "Samvar", "Ajiva"], hi: ["आश्रव", "बंध", "संवर", "अजीव"], hinglish: ["Ashrav", "Bandh", "Samvar", "Ajeev"] }, correct: 2,
    },
  },
  {
    id: "avashyak", source: "essentials", keywords: ["avashyak", "aavashyak", "six essentials", "chauvisattho", "vandana", "vandan", "kayotsarg", "kausagga", "pachchakkhan", "आवश्यक", "छह आवश्यक", "वंदना", "कायोत्सर्ग", "चउविसंथो", "पच्चक्खाण"],
    title: { en: "The six Avashyaks", hi: "छह आवश्यक", hinglish: "Chhah Avashyak" },
    text: {
      en: "Avashyak means what must be done every day. The six are Samayik, Chaturvinshati-stava (praise of the 24 Tirthankars), Vandana, Pratikraman, Kayotsarg, and Pratyakhyan. Together they bring calm, humility, and self-reflection.",
      hi: "आवश्यक यानी जो प्रतिदिन करना ही चाहिए। ये छह हैं: सामायिक, चतुर्विंशति-स्तव यानी 24 तीर्थंकरों की स्तुति, वंदना, प्रतिक्रमण, कायोत्सर्ग और प्रत्याख्यान। इनसे समता, विनय और आत्म-चिंतन बढ़ता है।",
      hinglish: "Avashyak yaani jo pratidin karna hi chahiye. Yeh chhah hain: Samayik, Chaturvinshati-stav yaani 24 Tirthankaron ki stuti, Vandana, Pratikraman, Kayotsarg aur Pratyakhyan. Inse samta, vinay aur aatma-chintan badhta hai.",
    },
    question: {
      prompt: { en: "How many Avashyaks are there?", hi: "आवश्यक कितने हैं?", hinglish: "Avashyak kitne hain?" },
      options: { en: ["4", "5", "6", "9"], hi: ["4", "5", "6", "9"], hinglish: ["4", "5", "6", "9"] }, correct: 2,
    },
  },
  {
    id: "barahvrat", source: "jivaAjiva", keywords: ["12 vrat", "barah vrat", "twelve vows", "gunavrat", "shikshavrat", "paushadh", "poshadh", "deshavakashik", "बारह व्रत", "गुणव्रत", "शिक्षाव्रत", "पौषध", "देशावकाशिक", "अतिथि संविभाग"],
    title: { en: "The twelve vows of a Shravak", hi: "श्रावक के बारह व्रत", hinglish: "Shravak ke barah vrat" },
    text: {
      en: "A Shravak or Shravika can take twelve vows: five Anuvrats, three Gunavrats, and four Shikshavrats. The four Shikshavrats are Samayik, Deshavakashik, Paushadh, and Atithi Samvibhag. Each person takes as much as they can truly keep.",
      hi: "श्रावक-श्राविका के बारह व्रत होते हैं: पाँच अणुव्रत, तीन गुणव्रत और चार शिक्षाव्रत। चार शिक्षाव्रत हैं: सामायिक, देशावकाशिक, पौषध और अतिथि संविभाग। व्रत उतना ही लें जितना सच्चे मन से निभा सकें।",
      hinglish: "Shravak-Shravika ke barah vrat hote hain: paanch Anuvrat, teen Gunavrat aur chaar Shikshavrat. Chaar Shikshavrat hain: Samayik, Deshavakashik, Paushadh aur Atithi Samvibhag. Vrat utna hi lein jitna sachche mann se nibha sakein.",
    },
    question: {
      prompt: { en: "Which of these is a Shikshavrat?", hi: "इनमें से शिक्षाव्रत कौन-सा है?", hinglish: "Inmein se Shikshavrat kaunsa hai?" },
      options: { en: ["Satya", "Paushadh", "Achaurya", "Aparigraha"], hi: ["सत्य", "पौषध", "अचौर्य", "अपरिग्रह"], hinglish: ["Satya", "Paushadh", "Achaurya", "Aparigraha"] }, correct: 1,
    },
  },
  {
    id: "agam", source: "agam", keywords: ["agam", "aagam", "agams", "scripture", "scriptures", "sutra", "shastra", "dashvaikalik", "uttaradhyayan", "आगम", "शास्त्र", "सूत्र", "दशवैकालिक", "उत्तराध्ययन"],
    title: { en: "The 32 Agams", hi: "बत्तीस आगम", hinglish: "32 Agam" },
    text: {
      en: "The Agams hold Bhagwan Mahavir's teaching, arranged by his Gandhars. The Shwetambar Sthanakvasi tradition accepts 32: 11 Ang, 12 Upang, 4 Mool, 4 Chhed, and 1 Avashyak Sutra. Dashvaikalik and Uttaradhyayan are two of the Mool Sutras.",
      hi: "आगम में भगवान महावीर की वाणी है, जिसे गणधरों ने सूत्र रूप में गूँथा। श्वेतांबर स्थानकवासी परंपरा 32 आगम मानती है: 11 अंग, 12 उपांग, 4 मूल, 4 छेद और 1 आवश्यक सूत्र। दशवैकालिक और उत्तराध्ययन मूल सूत्र हैं।",
      hinglish: "Agam mein Bhagwan Mahavir ki vaani hai, jise Gandharon ne sutra roop mein goontha. Shwetambar Sthanakvasi parampara 32 Agam maanti hai: 11 Ang, 12 Upang, 4 Mool, 4 Chhed aur 1 Avashyak Sutra. Dashvaikalik aur Uttaradhyayan Mool Sutra hain.",
    },
    question: {
      prompt: { en: "How many Agams does the Sthanakvasi tradition accept?", hi: "स्थानकवासी परंपरा कितने आगम मानती है?", hinglish: "Sthanakvasi parampara kitne Agam maanti hai?" },
      options: { en: ["11", "24", "32", "45"], hi: ["11", "24", "32", "45"], hinglish: ["11", "24", "32", "45"] }, correct: 2,
    },
  },
  {
    id: "kashayjay", source: "dashvaikalik", keywords: ["winning over anger", "krodh par vijay", "क्रोध पर विजय", "conquer anger", "control anger", "gussa", "calm", "upsham", "santosh", "contentment", "humility", "गुस्सा", "उपशम", "संतोष", "विनय", "सरलता", "क्रोध को कैसे जीतें"],
    title: { en: "Winning over anger", hi: "क्रोध पर विजय", hinglish: "Krodh par vijay" },
    text: {
      en: "The Dashvaikalik Sutra gives a remedy for each passion. Overcome anger with calm, ego with humility, deceit with simplicity, and greed with contentment. When anger comes, pause, breathe, and say one Navkar before you speak.",
      hi: "दशवैकालिक सूत्र हर कषाय का उपाय बताता है। क्रोध को शांति से, मान को मृदुता से, माया को सरलता से और लोभ को संतोष से जीतें। क्रोध आए तो रुकें, गहरी साँस लें और बोलने से पहले एक नवकार गिनें।",
      hinglish: "Dashvaikalik Sutra har kashay ka upaay batata hai. Krodh ko shaanti se, maan ko mriduta se, maya ko saralta se aur lobh ko santosh se jeetein. Krodh aaye to rukein, gehri saans lein aur bolne se pehle ek Navkar ginein.",
    },
    question: {
      prompt: { en: "What overcomes greed?", hi: "लोभ को किससे जीतें?", hinglish: "Lobh ko kisse jeetein?" },
      options: { en: ["Anger", "Contentment", "More wealth", "Fear"], hi: ["क्रोध से", "संतोष से", "अधिक धन से", "भय से"], hinglish: ["Krodh se", "Santosh se", "Zyada dhan se", "Bhay se"] }, correct: 1,
    },
  },
  {
    id: "jayana", source: "dashvaikalik", keywords: ["jayana", "yatna", "jayna", "care", "careful", "awareness", "mindful", "यतना", "जयणा", "यत्न", "सावधानी", "विवेक"],
    title: { en: "Jayana, living with care", hi: "यतना", hinglish: "Yatna (Jayana)" },
    text: {
      en: "Jayana means doing everything with care, so that no living being is hurt. The Dashvaikalik Sutra asks us to walk, stand, sit, sleep, eat, and speak with care. Look at the ground as you walk, and close the tap when you are done.",
      hi: "यतना यानी हर काम सावधानी से करना, ताकि किसी जीव को कष्ट न हो। दशवैकालिक सूत्र कहता है कि चलना, खड़े होना, बैठना, सोना, खाना और बोलना, सब यतना से करें। देखकर चलें और काम होते ही नल बंद करें।",
      hinglish: "Yatna yaani har kaam saavdhani se karna, taaki kisi jeev ko kasht na ho. Dashvaikalik Sutra kehta hai ki chalna, khade hona, baithna, sona, khana aur bolna, sab yatna se karein. Dekhkar chalein aur kaam hote hi nal band karein.",
    },
    question: {
      prompt: { en: "What does Jayana mean?", hi: "यतना का अर्थ क्या है?", hinglish: "Yatna ka arth kya hai?" },
      options: { en: ["Speed", "Care", "Silence only", "Travel"], hi: ["जल्दी", "सावधानी", "केवल मौन", "यात्रा"], hinglish: ["Jaldi", "Saavdhani", "Sirf maun", "Yatra"] }, correct: 1,
    },
  },
];
