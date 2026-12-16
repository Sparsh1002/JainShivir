import type { Locale } from "./messages";

export type AuthMessages = {
  heading: string;
  demo: string;
  demoEmailHint: string;
  demoSignupHint: string;
  demoOutbox: string;
  copyOtpPath: string;
  otpPathCopied: string;
  otpPathCopyFailed: string;
  retry: string;
  loading: string;
  disabled: string;
  emailIntro: string;
  checkEmail: string;
  codeFor: string;
  availableIn: string;
  signUp: string;
  newHere: string;
  alreadyRegistered: string;
  signUpIntro: string;
  reviewHeading: string;
  verifyHeading: string;
  continue: string;
  back: string;
  step: string;
  displayName: string;
  invitationCode: string;
  invalidRegistration: string;
  invalidDemoEmail: string;
  email: string;
  requestCode: string;
  code: string;
  verify: string;
  startOver: string;
  resend: string;
  resendRequested: string;
  signedInAs: string;
  signOut: string;
  working: string;
  invalidEmail: string;
  invalidCode: string;
  unavailable: string;
};

export const authMessages: Record<Locale, AuthMessages> = {
  en: {
    heading: "Sign in",
    demo: "Local demo",
    demoEmailHint: "Try parent@example.test. This demo uses a local file, not email or SMS.",
    demoSignupHint: "Use an address ending in @example.test. The code is saved to a local file.",
    demoOutbox: "No email or SMS was sent. Open this file in your Shivir workspace and use the six digits inside:",
    copyOtpPath: "Copy file path",
    otpPathCopied: "Path copied. Paste it into the editor’s file picker.",
    otpPathCopyFailed: "Copy the path shown above.",
    retry: "Try again",
    loading: "Checking sign-in status...",
    disabled: "Sign-in is turned off.",
    emailIntro: "Use the email address linked to your Shivir account.",
    checkEmail: "If your details match, we sent a six-digit code. Check your inbox and spam folder.",
    codeFor: "Verification email:",
    availableIn: "You can request another code in",
    signUp: "Create an account",
    newHere: "New to Shivir?",
    alreadyRegistered: "Already have an account?",
    signUpIntro: "Start with your name and email. You don’t need an invitation to join.",
    reviewHeading: "Confirm your details",
    verifyHeading: "Enter the code",
    continue: "Continue",
    back: "Back",
    step: "Step {step} of {total}",
    displayName: "Your name",
    invitationCode: "Invitation code",
    invalidRegistration: "Check your details, then try again.",
    email: "Email address",
    requestCode: "Get sign-in code",
    code: "Six-digit code",
    verify: "Sign in",
    startOver: "Change email or details",
    resend: "Resend code",
    resendRequested: "A new code was requested. Use the latest code.",
    signedInAs: "Signed in as:",
    signOut: "Sign out",
    working: "Please wait...",
    invalidEmail: "Enter a valid email address.",
    invalidDemoEmail: "Enter a demo address ending in @example.test.",
    invalidCode: "The code is incorrect, expired, used, or out of attempts.",
    unavailable: "Sign-in is unavailable. Please try again.",
  },
  hi: {
    heading: "साइन इन करें",
    demo: "लोकल डेमो",
    demoEmailHint: "parent@example.test आज़माएँ। इस डेमो में कोड फ़ाइल में मिलता है, ईमेल या एसएमएस में नहीं।",
    demoSignupHint: "@example.test पर समाप्त होने वाला ईमेल डालें। कोड लोकल फ़ाइल में मिलेगा।",
    demoOutbox: "ईमेल या एसएमएस नहीं भेजा गया। शिविर वर्कस्पेस में यह फ़ाइल खोलें और उसके छह अंक डालें:",
    copyOtpPath: "फ़ाइल पथ कॉपी करें",
    otpPathCopied: "पथ कॉपी हो गया। इसे एडिटर के फ़ाइल पिकर में डालें।",
    otpPathCopyFailed: "ऊपर दिख रहा पथ कॉपी करें।",
    retry: "फिर कोशिश करें",
    loading: "साइन इन की स्थिति देख रहे हैं...",
    disabled: "साइन इन बंद है।",
    emailIntro: "अपने शिविर खाते से जुड़ा ईमेल पता इस्तेमाल करें।",
    checkEmail: "जानकारी सही होने पर छह अंकों का कोड भेजा गया है। इनबॉक्स और स्पैम फ़ोल्डर देखें।",
    codeFor: "सत्यापन का ईमेल:",
    availableIn: "नया कोड माँगने के लिए प्रतीक्षा करें:",
    signUp: "खाता बनाएँ",
    newHere: "शिविर में नए हैं?",
    alreadyRegistered: "क्या आपका खाता पहले से है?",
    signUpIntro: "अपना नाम और ईमेल डालें। खाता बनाने के लिए आमंत्रण ज़रूरी नहीं है।",
    reviewHeading: "अपनी जानकारी की पुष्टि करें",
    verifyHeading: "कोड डालें",
    continue: "आगे बढ़ें",
    back: "वापस",
    step: "चरण {step} / {total}",
    displayName: "आपका नाम",
    invitationCode: "आमंत्रण कोड",
    invalidRegistration: "अपनी जानकारी जाँचें, फिर कोशिश करें।",
    email: "ईमेल पता",
    requestCode: "कोड पाएँ",
    code: "छह अंकों का कोड",
    verify: "साइन इन करें",
    startOver: "ईमेल या जानकारी बदलें",
    resend: "कोड फिर भेजें",
    resendRequested: "नया कोड माँगा गया है। सबसे नया कोड इस्तेमाल करें।",
    signedInAs: "साइन इन किया है:",
    signOut: "साइन आउट करें",
    working: "कृपया प्रतीक्षा करें...",
    invalidEmail: "सही ईमेल पता डालें।",
    invalidDemoEmail: "@example.test पर समाप्त होने वाला डेमो ईमेल डालें।",
    invalidCode: "कोड गलत है, उसकी समय सीमा खत्म हो गई है, वह पहले इस्तेमाल हो चुका है या कोशिशों की सीमा खत्म हो गई है।",
    unavailable: "साइन इन नहीं हो पा रहा है। फिर कोशिश करें।",
  },
  hinglish: {
    heading: "Sign in karein",
    demo: "Local demo",
    demoEmailHint: "parent@example.test try karein. Demo code local file mein milta hai, email ya SMS mein nahi.",
    demoSignupHint: "@example.test wala email use karein. Code local file mein save hoga.",
    demoOutbox: "Email ya SMS nahi bheja gaya. Shivir workspace mein yeh file kholein aur andar ke chhe ank daalein:",
    copyOtpPath: "File path copy karein",
    otpPathCopied: "Path copy ho gaya. Editor ke file picker mein paste karein.",
    otpPathCopyFailed: "Upar dikh raha path copy karein.",
    retry: "Phir try karein",
    loading: "Sign-in status check ho raha hai...",
    disabled: "Sign-in band hai.",
    emailIntro: "Apne Shivir account se linked email use karein.",
    checkEmail: "Details sahi hain toh chhe ankon ka code bheja gaya hai. Inbox aur spam folder dekhein.",
    codeFor: "Verification email:",
    availableIn: "Naya code maangne ke liye intezaar:",
    signUp: "Account banayein",
    newHere: "Shivir mein naye hain?",
    alreadyRegistered: "Pehle se account hai?",
    signUpIntro: "Apna naam aur email daalein. Account banane ke liye invite zaroori nahi hai.",
    reviewHeading: "Apni details confirm karein",
    verifyHeading: "Code daalein",
    continue: "Aage badhein",
    back: "Peechhe",
    step: "Step {step} / {total}",
    displayName: "Aapka naam",
    invitationCode: "Invite code",
    invalidRegistration: "Apni details check karke phir try karein.",
    email: "Email address",
    requestCode: "Code lein",
    code: "Chhe ankon ka code",
    verify: "Sign in karein",
    startOver: "Email ya details badlein",
    resend: "Code dobara bhejein",
    resendRequested: "Naya code request kiya gaya hai. Sabse naya code use karein.",
    signedInAs: "Sign-in naam:",
    signOut: "Sign out karein",
    working: "Thoda intezaar karein...",
    invalidEmail: "Sahi email address daalein.",
    invalidDemoEmail: "@example.test par khatam hone wala demo email daalein.",
    invalidCode: "Code galat hai, expire ho gaya hai, pehle use ho chuka hai, ya tries khatam ho gayi hain.",
    unavailable: "Sign in nahi ho pa raha hai. Dobara try karein.",
  },
};
