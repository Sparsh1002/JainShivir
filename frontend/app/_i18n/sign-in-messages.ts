import type { Locale } from "./messages";

const en = {
  open: "Help and privacy", neverShare: "Keep this code to yourself. Shivir staff will never ask for it.",
  trouble: "Can’t sign in?", intro: "There is no password. Sign in with a 6-digit code sent to your WhatsApp number or email.",
  items: [
    { q: "The code did not arrive", a: "For WhatsApp, check that the number can receive WhatsApp messages, wait for the timer, then ask for a new code. For email, check the inbox and spam folder." },
    { q: "I changed or lost my phone number", a: "If your account also has a verified email address, choose Email and sign in with that. You can then add your new WhatsApp number in your profile." },
    { q: "I can’t use my phone or my email", a: "Ask your Shivir organizer. They can check who you are and save your new number or email for your children. Then create an account with it." },
    { q: "It says the code is wrong", a: "Only the newest code works, and only for a few minutes. Ask for a new one and enter all 6 digits." },
  ],
  useEmail: "Sign in with email", usePhone: "Sign in with phone",
};

export const signInMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    open: "सहायता और गोपनीयता", neverShare: "यह कोड किसी को न बताएँ। शिविर का कोई भी कार्यकर्ता इसे कभी नहीं माँगेगा।",
    trouble: "लॉगिन नहीं हो रहा?", intro: "कोई पासवर्ड नहीं है। व्हाट्सऐप नंबर या ईमेल पर भेजे गए 6 अंकों के कोड से लॉगिन करें।",
    items: [
      { q: "कोड नहीं आया", a: "व्हाट्सऐप के लिए जाँचें कि नंबर पर व्हाट्सऐप संदेश आ सकते हैं, समय पूरा होने दें, फिर नया कोड माँगें। ईमेल के लिए इनबॉक्स और स्पैम फ़ोल्डर देखें।" },
      { q: "मेरा फ़ोन नंबर बदल गया या खो गया", a: "अगर आपके खाते में सत्यापित ईमेल भी है, तो ईमेल चुनकर लॉगिन करें। फिर प्रोफ़ाइल में नया व्हाट्सऐप नंबर जोड़ें।" },
      { q: "फ़ोन और ईमेल दोनों उपलब्ध नहीं हैं", a: "अपने शिविर के आयोजक से बात करें। वे आपकी पहचान जाँचकर बच्चों के लिए आपका नया नंबर या ईमेल दर्ज कर सकते हैं। फिर उसी से खाता बनाएँ।" },
      { q: "कोड गलत बता रहा है", a: "केवल सबसे नया कोड कुछ मिनट तक काम करता है। नया कोड माँगें और पूरे 6 अंक भरें।" },
    ],
    useEmail: "ईमेल से लॉगिन करें", usePhone: "फ़ोन से लॉगिन करें",
  },
  hinglish: {
    open: "Help aur privacy", neverShare: "Yeh code kisi ko na batayein. Shivir staff ise kabhi nahi maangega.",
    trouble: "Login nahi ho raha?", intro: "Koi password nahi hai. WhatsApp number ya email par bheje gaye 6-digit code se sign in karein.",
    items: [
      { q: "Code nahi aaya", a: "WhatsApp ke liye check karein ki number par WhatsApp messages aa sakein, timer poora hone dein, phir naya code maangein. Email ke liye inbox aur spam folder dekhein." },
      { q: "Mera phone number badal gaya ya kho gaya", a: "Agar account mein verified email bhi hai, toh Email chunkar login karein. Phir profile mein naya WhatsApp number jodein." },
      { q: "Phone aur email dono nahi hain", a: "Apne Shivir organizer se baat karein. Woh aapki pehchaan check karke bachchon ke liye aapka naya number ya email darj kar sakte hain. Phir usi se account banayein." },
      { q: "Code galat bata raha hai", a: "Sirf sabse naya code kuch minute tak chalta hai. Naya code maangein aur poore 6 digit bharein." },
    ],
    useEmail: "Email se login karein", usePhone: "Phone se login karein",
  },
};
