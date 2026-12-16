import type { Locale } from "./messages";

const en = {
  heading: "Complete your profile", verified: "Contact verified", india: "India",
  age: "Age", state: "State or union territory", city: "City or town",
  chooseState: "Choose your state", chooseCity: "Choose your city",
  phone: "Mobile number", email: "Email address (optional)",
  alternateHint: "This is a contact detail only. It won’t work for sign-in until verified.",
  demoCode: "Local demo code (no email or SMS sent):",
  demoContact: "Use any valid email or mobile number for this demo.",
  invalidAge: "Enter a whole number between 18 and 125.",
  invalidLocation: "Choose an Indian state and a city in that state.",
  expired: "Verification expired. Go back and request a new code.",
};

export const profileMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    heading: "अपनी प्रोफ़ाइल पूरी करें", verified: "संपर्क सत्यापित", india: "भारत",
    age: "उम्र", state: "राज्य या केंद्र शासित प्रदेश", city: "शहर या कस्बा",
    chooseState: "राज्य चुनें", chooseCity: "शहर चुनें",
    phone: "मोबाइल नंबर", email: "ईमेल पता (वैकल्पिक)",
    alternateHint: "यह केवल संपर्क के लिए है। सत्यापन के बिना इससे साइन इन नहीं होगा।",
    demoCode: "लोकल डेमो कोड (ईमेल या एसएमएस नहीं भेजा गया):",
    demoContact: "डेमो में कोई भी मान्य ईमेल या मोबाइल नंबर इस्तेमाल करें।",
    invalidAge: "18 से 125 के बीच पूरी उम्र दर्ज करें।",
    invalidLocation: "भारत का एक राज्य और उसी राज्य का शहर चुनें।",
    expired: "सत्यापन की अवधि खत्म हो गई। वापस जाकर नया कोड माँगें।",
  },
  hinglish: {
    heading: "Apni profile poori karein", verified: "Contact verified", india: "India",
    age: "Age", state: "State ya union territory", city: "City ya town",
    chooseState: "State chunein", chooseCity: "City chunein",
    phone: "Mobile number", email: "Email address (optional)",
    alternateHint: "Yeh sirf contact ke liye hai. Verify kiye bina isse sign in nahi hoga.",
    demoCode: "Local demo code (email ya SMS nahi bheja gaya):",
    demoContact: "Demo ke liye koi bhi valid email ya mobile number use karein.",
    invalidAge: "18 aur 125 ke beech poori age daalein.",
    invalidLocation: "India ka state aur usi state ki city chunein.",
    expired: "Verification expire ho gaya. Peechhe jaakar naya code maangein.",
  },
};
