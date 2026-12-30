import type { Locale } from "./messages";

// Keep this version in sync with the API's signup notice version.
export const signupNoticeVersion = "2026-12-28-v6";

const en = {
  privacy: "Privacy notice",
  notice: "We use your name and verified email or phone for your account, your date of birth to check that you are 18 or older, and your state and city for your profile. A photo is optional, and only you see it in the app. In quizzes, others see your avatar, short name, and score. The quiz team and super admins see your full name, times, score, and answers, and can download them. For a child in a Shivir, organizers keep the child’s name, a parent’s phone number, attendance, and daily Tap, and the birth date only when two children have the same name. When you verify that number, you see the child’s record. Questions to the AI helper go to an AI service without your name. Super admins read feedback you send, with your name. We keep a log of important actions for 365 days. You can delete your account at any time.",
  more: "Read the full privacy policy",
  link: "/en/privacy/",
  birthDate: "Date of birth",
  invalidBirthDate: "Enter a valid date of birth for someone 18 or older.",
  acknowledgement: "I’m at least 18 and have read the privacy notice.",
  updated: "Confirm your age and the privacy notice. If the notice has changed, refresh this page.",
};

export type SignupPolicyCopy = typeof en;

export const signupPolicy: Record<Locale, SignupPolicyCopy> = {
  en,
  hi: {
    privacy: "गोपनीयता सूचना",
    notice: "आपका नाम और सत्यापित ईमेल या फ़ोन खाते के लिए, जन्मतिथि यह जाँचने के लिए कि आप 18 साल या उससे बड़े हैं, और राज्य व शहर प्रोफ़ाइल के लिए लिए जाते हैं। फ़ोटो लगाना ज़रूरी नहीं है और ऐप में वह केवल आपको दिखती है। प्रश्नोत्तरी में दूसरों को आपका अवतार, छोटा नाम और अंक दिखते हैं। प्रश्नोत्तरी की टीम और मुख्य व्यवस्थापक आपका पूरा नाम, समय, अंक और उत्तर देख और डाउनलोड कर सकते हैं। शिविर के बच्चे के लिए आयोजक बच्चे का नाम, अभिभावक का फ़ोन, उपस्थिति और रोज़ का तप रखते हैं, और जन्म तिथि केवल तब जब दो बच्चों का नाम एक जैसा हो। उस नंबर का सत्यापन करने पर आपको बच्चे का रिकॉर्ड दिखता है। AI सहायक से पूछे सवाल आपके नाम के बिना AI सेवा को जाते हैं। आपके भेजे सुझाव मुख्य व्यवस्थापक आपके नाम के साथ पढ़ते हैं। ज़रूरी कामों का लॉग 365 दिन रहता है। आप अपना खाता कभी भी मिटा सकते हैं।",
    more: "पूरी गोपनीयता नीति पढ़ें",
    link: "/privacy/",
    birthDate: "जन्मतिथि",
    invalidBirthDate: "18 वर्ष या अधिक उम्र की सही जन्मतिथि दर्ज करें।",
    acknowledgement: "मेरी उम्र कम से कम 18 वर्ष है और मैंने गोपनीयता सूचना पढ़ ली है।",
    updated: "अपनी उम्र और गोपनीयता सूचना की पुष्टि करें। सूचना बदल गई हो तो पेज रीफ़्रेश करें।",
  },
  hinglish: {
    privacy: "Privacy notice",
    notice: "Aapka naam aur verified email ya phone account ke liye, date of birth yeh check karne ke liye ki aap 18 saal ya usse bade hain, aur state aur city profile ke liye liye jaate hain. Photo lagana zaroori nahi hai aur app mein woh sirf aapko dikhti hai. Quizzes mein doosron ko aapka avatar, chhota naam aur score dikhta hai. Quiz team aur super admins aapka poora naam, time, score aur answers dekh aur download kar sakte hain. Shivir ke bachche ke liye organizers bachche ka naam, parent ka phone, attendance aur roz ka Tap rakhte hain, aur birth date sirf tab jab do bachchon ka naam ek jaisa ho. Us number ko verify karne par aapko bachche ka record dikhta hai. AI helper se pooche sawaal aapke naam ke bina AI service ko jaate hain. Aapka bheja feedback super admins aapke naam ke saath padhte hain. Zaroori kaamon ka log 365 din rehta hai. Aap apna account kabhi bhi delete kar sakte hain.",
    more: "Poori privacy policy padhein",
    link: "/hinglish/privacy/",
    birthDate: "Date of birth",
    invalidBirthDate: "18 ya usse zyada age ki sahi date of birth daalein.",
    acknowledgement: "Meri age kam se kam 18 hai aur maine privacy notice padh liya hai.",
    updated: "Age aur privacy notice confirm karein. Notice badal gaya ho toh page refresh karein.",
  },
};
