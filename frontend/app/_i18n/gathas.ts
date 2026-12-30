import type { Locale } from "./messages";

export type Gatha = { id: string; lines: [string, string]; source: Record<"en" | "hi", string>; meaning: Record<Locale, string>; ask: Record<Locale, string> };

// Verses and meanings follow the Sthanakvasi editions on jainqq.org. Verse numbers differ a little between editions.
// A qualified person still has to approve them before families rely on them.
export const gathas: Gatha[] = [
  {
    id: "dhammo", lines: ["धम्मो मंगलमुक्किट्ठं, अहिंसा संजमो तवो।", "देवा वि तं नमंसंति, जस्स धम्मे सया मणो॥"],
    source: { hi: "दशवैकालिक सूत्र, अध्ययन 1, गाथा 1", en: "Dashvaikalik Sutra, chapter 1, verse 1" },
    meaning: {
      hi: "धर्म सबसे बड़ा मंगल है। अहिंसा, संयम और तप ही धर्म है। जिसका मन सदा धर्म में लगा रहता है, उसे देव भी नमन करते हैं।",
      hinglish: "Dharm sabse bada mangal hai. Ahimsa, sanyam aur tap hi dharm hai. Jiska mann sada dharm mein laga rehta hai, use dev bhi naman karte hain.",
      en: "Dharma is the highest blessing. It is non-violence, self-restraint, and austerity. Even the gods bow to one whose mind is always in dharma.",
    },
    ask: { hi: "अहिंसा क्या है?", hinglish: "Ahimsa kya hai?", en: "What is Ahimsa?" },
  },
  {
    id: "uvasamena", lines: ["उवसमेण हणे कोहं, माणं मद्दवया जिणे।", "मायं चऽज्जवभावेण, लोभं संतोसओ जिणे॥"],
    source: { hi: "दशवैकालिक सूत्र, अध्ययन 8, गाथा 38", en: "Dashvaikalik Sutra, chapter 8, verse 38" },
    meaning: {
      hi: "क्रोध को शांति से, मान को मृदुता से, माया को सरलता से और लोभ को संतोष से जीतें।",
      hinglish: "Krodh ko shaanti se, maan ko mriduta se, maya ko saralta se aur lobh ko santosh se jeetein.",
      en: "Overcome anger with calm, pride with gentleness, deceit with simplicity, and greed with contentment.",
    },
    ask: { hi: "क्रोध पर विजय कैसे पाएँ?", hinglish: "Krodh par vijay kaise paayein?", en: "How do I conquer anger?" },
  },
  {
    id: "jo-sahassam", lines: ["जो सहस्सं सहस्साणं, संगामे दुज्जए जिणे।", "एगं जिणेज्ज अप्पाणं, एस से परमो जओ॥"],
    source: { hi: "उत्तराध्ययन सूत्र, अध्ययन 9, गाथा 34", en: "Uttaradhyayan Sutra, chapter 9, verse 34" },
    meaning: {
      hi: "कोई युद्ध में लाखों योद्धाओं को जीत ले, उससे बड़ी विजय उसकी है जो अकेले अपने आप को जीत ले।",
      hinglish: "Koi yuddh mein laakhon yoddhaon ko jeet le, usse badi vijay uski hai jo akele apne aap ko jeet le.",
      en: "Greater than winning against a million warriors is winning over one's own self. That is the highest victory.",
    },
    ask: { hi: "जय जिनेन्द्र का अर्थ क्या है?", hinglish: "Jai Jinendra ka arth kya hai?", en: "What does Jai Jinendra mean?" },
  },
  {
    id: "savve-jiva", lines: ["सव्वे जीवा वि इच्छंति, जीविउं न मरिज्जिउं।", "तम्हा पाणिवहं घोरं, निग्गंथा वज्जयंति णं॥"],
    source: { hi: "दशवैकालिक सूत्र, अध्ययन 6, गाथा 10", en: "Dashvaikalik Sutra, chapter 6, verse 10" },
    meaning: {
      hi: "सभी जीव जीना चाहते हैं, मरना कोई नहीं चाहता। इसलिए निर्ग्रंथ मुनि जीव-हिंसा का पूरी तरह त्याग करते हैं।",
      hinglish: "Sabhi jeev jeena chahte hain, marna koi nahi chahta. Isliye nirgranth muni jeev-hinsa ka poori tarah tyaag karte hain.",
      en: "All living beings want to live, and none wants to die. That is why monks give up harming life completely.",
    },
    ask: { hi: "जीव और इंद्रियाँ क्या हैं?", hinglish: "Jeev aur indriyan kya hain?", en: "What are living beings and senses?" },
  },
  {
    id: "appa-katta", lines: ["अप्पा कत्ता विकत्ता य, दुहाण य सुहाण य।", "अप्पा मित्तममित्तं च, दुप्पट्ठिय-सुपट्ठिओ॥"],
    source: { hi: "उत्तराध्ययन सूत्र, अध्ययन 20, गाथा 37", en: "Uttaradhyayan Sutra, chapter 20, verse 37" },
    meaning: {
      hi: "अपने सुख और दुख का कर्ता आत्मा स्वयं है। अच्छे मार्ग पर चलती आत्मा ही अपनी मित्र है, और बुरे मार्ग पर चलती आत्मा ही अपनी शत्रु।",
      hinglish: "Apne sukh aur dukh ka karta aatma swayam hai. Achhe marg par chalti aatma hi apni mitra hai, aur bure marg par chalti aatma hi apni shatru.",
      en: "The soul makes its own happiness and sorrow. On the right path the soul is its own friend, and on the wrong path its own enemy.",
    },
    ask: { hi: "कर्म क्या है?", hinglish: "Karma kya hai?", en: "What is karma?" },
  },
  {
    id: "duma-pattae", lines: ["दुमपत्तए पंडुयए जहा, निवडइ राइगणाण अच्चए।", "एवं मणुयाण जीवियं, समयं गोयम! मा पमायए॥"],
    source: { hi: "उत्तराध्ययन सूत्र, अध्ययन 10, गाथा 1", en: "Uttaradhyayan Sutra, chapter 10, verse 1" },
    meaning: {
      hi: "जैसे समय बीतने पर पेड़ का पका पत्ता झड़ जाता है, वैसा ही मनुष्य का जीवन है। इसलिए हे गौतम, क्षण भर भी प्रमाद मत करो।",
      hinglish: "Jaise samay beetne par ped ka paka patta jhad jaata hai, waisa hi manushya ka jeevan hai. Isliye he Gautam, kshan bhar bhi pramaad mat karo.",
      en: "As a ripe leaf falls when its days are over, so does human life. Therefore, Gautam, do not be careless even for a moment.",
    },
    ask: { hi: "सामायिक कैसे करें?", hinglish: "Samayik kaise karein?", en: "How do I do a Samayik?" },
  },
  {
    id: "koho-piim", lines: ["कोहो पीइं पणासेइ, माणो विणयनासणो।", "माया मित्ताणि नासेइ, लोभो सव्वविणासणो॥"],
    source: { hi: "दशवैकालिक सूत्र, अध्ययन 8, गाथा 37", en: "Dashvaikalik Sutra, chapter 8, verse 37" },
    meaning: {
      hi: "क्रोध प्रेम को, मान विनय को और माया मित्रता को नष्ट करती है। लोभ तो सब कुछ नष्ट कर देता है।",
      hinglish: "Krodh prem ko, maan vinay ko aur maya mitrata ko nasht karti hai. Lobh to sab kuch nasht kar deta hai.",
      en: "Anger destroys love, pride destroys humility, and deceit destroys friendship. Greed destroys everything.",
    },
    ask: { hi: "चार कषाय कौन-से हैं?", hinglish: "Chaar kashay kaunse hain?", en: "What are the four kashays?" },
  },
  {
    id: "kusagge", lines: ["कुसग्गे जह ओसबिंदुए, थोवं चिट्ठइ लंबमाणए।", "एवं मणुयाण जीवियं, समयं गोयम! मा पमायए॥"],
    source: { hi: "उत्तराध्ययन सूत्र, अध्ययन 10, गाथा 2", en: "Uttaradhyayan Sutra, chapter 10, verse 2" },
    meaning: {
      hi: "घास की नोक पर ठहरी ओस की बूँद जैसा ही मनुष्य का जीवन थोड़े समय का है। इसलिए हे गौतम, क्षण भर भी प्रमाद मत करो।",
      hinglish: "Ghaas ki nok par thehri os ki boond jaisa hi manushya ka jeevan thode samay ka hai. Isliye he Gautam, kshan bhar bhi pramaad mat karo.",
      en: "Human life is as brief as a dewdrop on the tip of a blade of grass. Therefore, Gautam, do not be careless even for a moment.",
    },
    ask: { hi: "छह आवश्यक क्या हैं?", hinglish: "Chhah avashyak kya hain?", en: "What are the six avashyaks?" },
  },
  {
    id: "khamemi", lines: ["खामेमि सव्वे जीवा, सव्वे जीवा खमंतु मे।", "मित्ती मे सव्वभूएसु, वेरं मज्झ न केणइ॥"],
    source: { hi: "आवश्यक सूत्र, प्रतिक्रमण", en: "Avashyak Sutra, Pratikraman" },
    meaning: {
      hi: "मैं सभी जीवों को क्षमा करता हूँ, सभी जीव मुझे क्षमा करें। सब प्राणियों से मेरी मैत्री है, मेरा किसी से वैर नहीं।",
      hinglish: "Main sabhi jeevon ko kshama karta hoon, sabhi jeev mujhe kshama karein. Sab praaniyon se meri maitri hai, mera kisi se vair nahi.",
      en: "I forgive all living beings, and may all living beings forgive me. I am a friend to all, and an enemy to none.",
    },
    ask: { hi: "प्रतिक्रमण और क्षमा क्या है?", hinglish: "Pratikraman aur kshama kya hai?", en: "What are Pratikraman and forgiveness?" },
  },
];
