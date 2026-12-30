import type { Locale } from "./messages";

export const loginCoverMessages: Record<Locale, { title: string; ended: string; other: string }> = {
  en: {
    title: "Sign in again",
    ended: "Your login has ended. Anything you had not saved yet is still on this page, out of sight. Sign in with the same account to go on, and keep this page open until then.",
    other: "If someone else signs in, it is deleted.",
  },
  hi: {
    title: "फिर लॉगिन करें",
    ended: "आपका लॉगिन समाप्त हो गया है। जो आपने अभी सेव नहीं किया था, वह इसी पेज पर है, पर दिखाई नहीं देता। आगे बढ़ने के लिए उसी खाते से लॉगिन करें और तब तक यह पेज खुला रखें।",
    other: "किसी और के लॉगिन करने पर वह हट जाएगा।",
  },
  hinglish: {
    title: "Dobara sign in karein",
    ended: "Aapka login khatam ho gaya hai. Jo aapne abhi save nahin kiya tha, woh isi page par hai, par dikhta nahin. Aage badhne ke liye usi account se sign in karein aur tab tak yeh page khula rakhein.",
    other: "Kisi aur ke sign in karne par woh hat jaayega.",
  },
};
