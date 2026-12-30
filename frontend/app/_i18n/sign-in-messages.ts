import type { Locale } from "./messages";

const en = {
  open: "Help and privacy", neverShare: "Keep this code to yourself. Shivir staff will never ask for it.",
  trouble: "Forgot password or can’t sign in?", intro: "There is no password to remember. Each time you sign in, we send a new 6-digit code.",
  items: [
    { q: "The code did not arrive", a: "Check the number or email address, wait for the timer to finish, then ask for a new code. For email, look in the spam folder too." },
    { q: "I changed or lost my phone number", a: "If your account also has a verified email address, choose Email and sign in with that. You can then add your new number in your profile." },
    { q: "I can’t use my phone or my email", a: "Ask your Shivir organizer. They can check who you are and save your new number or email for your children. Then create an account with it." },
    { q: "It says the code is wrong", a: "Only the newest code works, and only for a few minutes. Ask for a new one and enter all 6 digits." },
  ],
  useEmail: "Sign in with email", usePhone: "Sign in with phone",
};

export const signInMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    open: "सहायता और गोपनीयता", neverShare: "यह कोड किसी को न बताएँ। शिविर का कोई भी कार्यकर्ता इसे कभी नहीं माँगेगा।",
    trouble: "पासवर्ड भूल गए या लॉगिन नहीं हो रहा?", intro: "कोई पासवर्ड याद रखने की ज़रूरत नहीं है। हर बार लॉगिन करने पर हम 6 अंकों का नया कोड भेजते हैं।",
    items: [
      { q: "कोड नहीं आया", a: "नंबर या ईमेल पता जाँचें, समय पूरा होने दें, फिर नया कोड माँगें। ईमेल के लिए स्पैम फ़ोल्डर भी देखें।" },
      { q: "मेरा फ़ोन नंबर बदल गया या खो गया", a: "अगर आपके खाते में सत्यापित ईमेल भी है, तो ईमेल चुनकर लॉगिन करें। फिर प्रोफ़ाइल में नया नंबर जोड़ें।" },
      { q: "फ़ोन और ईमेल दोनों उपलब्ध नहीं हैं", a: "अपने शिविर के आयोजक से बात करें। वे आपकी पहचान जाँचकर बच्चों के लिए आपका नया नंबर या ईमेल दर्ज कर सकते हैं। फिर उसी से खाता बनाएँ।" },
      { q: "कोड गलत बता रहा है", a: "केवल सबसे नया कोड कुछ मिनट तक काम करता है। नया कोड माँगें और पूरे 6 अंक भरें।" },
    ],
    useEmail: "ईमेल से लॉगिन करें", usePhone: "फ़ोन से लॉगिन करें",
  },
  hinglish: {
    open: "Help aur privacy", neverShare: "Yeh code kisi ko na batayein. Shivir staff ise kabhi nahi maangega.",
    trouble: "Password bhool gaye ya login nahi ho raha?", intro: "Koi password yaad rakhne ki zaroorat nahi. Har baar login karne par hum 6 digit ka naya code bhejte hain.",
    items: [
      { q: "Code nahi aaya", a: "Number ya email check karein, timer poora hone dein, phir naya code maangein. Email ke liye spam folder bhi dekhein." },
      { q: "Mera phone number badal gaya ya kho gaya", a: "Agar account mein verified email bhi hai, toh Email chunkar login karein. Phir profile mein naya number jodein." },
      { q: "Phone aur email dono nahi hain", a: "Apne Shivir organizer se baat karein. Woh aapki pehchaan check karke bachchon ke liye aapka naya number ya email darj kar sakte hain. Phir usi se account banayein." },
      { q: "Code galat bata raha hai", a: "Sirf sabse naya code kuch minute tak chalta hai. Naya code maangein aur poore 6 digit bharein." },
    ],
    useEmail: "Email se login karein", usePhone: "Phone se login karein",
  },
};
