import type { Locale } from "./messages";

// Keep this version in sync with the API's signup notice version.
export const signupNoticeVersion = "2026-12-14-v2";

const en = {
  privacy: "Privacy notice",
  notice: "We use your name and verified contact to manage your account, your age for adult eligibility, and your Indian state and city for your profile. An additional contact is not verified for sign-in. A verified phone can link records if an organizer recorded that number for a child.",
  birthDate: "Date of birth",
  invalidBirthDate: "Enter a valid date of birth for someone 18 or older.",
  useEmailForInvite: "For an email invitation, choose Email and use the invited address.",
  acknowledgement: "I’m at least 18 and have read the privacy notice.",
  updated: "Confirm your age and the privacy notice. If the notice has changed, refresh this page.",
  invite: "Have an invitation? (optional)",
};

export type SignupPolicyCopy = typeof en;

export const signupPolicy: Record<Locale, SignupPolicyCopy> = {
  en,
  hi: {
    privacy: "गोपनीयता सूचना",
    notice: "हम खाते के लिए आपका नाम और सत्यापित संपर्क, वयस्क होने की जाँच के लिए उम्र और प्रोफ़ाइल के लिए भारतीय राज्य व शहर इस्तेमाल करते हैं। अतिरिक्त संपर्क साइन इन के लिए सत्यापित नहीं है। आयोजक ने बच्चे के लिए जो फ़ोन दर्ज किया है, उसके सत्यापन पर रिकॉर्ड जुड़ सकता है।",
    birthDate: "जन्मतिथि",
    invalidBirthDate: "18 वर्ष या अधिक उम्र की सही जन्मतिथि दर्ज करें।",
    useEmailForInvite: "ईमेल आमंत्रण के लिए ईमेल चुनें और आमंत्रित पता इस्तेमाल करें।",
    acknowledgement: "मेरी उम्र कम से कम 18 वर्ष है और मैंने गोपनीयता सूचना पढ़ ली है।",
    updated: "अपनी उम्र और गोपनीयता सूचना की पुष्टि करें। सूचना बदल गई हो तो पेज रीफ़्रेश करें।",
    invite: "क्या आपके पास आमंत्रण है? (वैकल्पिक)",
  },
  hinglish: {
    privacy: "Privacy notice",
    notice: "Account ke liye naam aur verified contact, adult eligibility ke liye age, aur profile ke liye Indian state aur city use karte hain. Extra contact sign-in ke liye verified nahi hai. Organizer ne jo phone bachche ke liye record kiya hai, use verify karne par record link ho sakta hai.",
    birthDate: "Date of birth",
    invalidBirthDate: "18 ya usse zyada age ki sahi date of birth daalein.",
    useEmailForInvite: "Email invite ke liye Email chunein aur invited address use karein.",
    acknowledgement: "Meri age kam se kam 18 hai aur maine privacy notice padh liya hai.",
    updated: "Age aur privacy notice confirm karein. Notice badal gaya ho toh page refresh karein.",
    invite: "Invite mila hai? (optional)",
  },
};
