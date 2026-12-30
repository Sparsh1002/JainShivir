import type { Net, Trouble } from "../_components/connection";
import type { Locale } from "./messages";

// One set of words for everything that needs internet, so every page says it the same way.
type Lost = Exclude<Net, "online">;
type ConnectionMessages = {
  strip: Record<Lost | "back", string>;
  // In place of something that could not be shown.
  trouble: Record<Trouble, { title: string; body: string }>;
  // After a button. "{why}" says what happened.
  unsaved: string; why: Record<Lost | "slow", string>;
  retry: string; trying: string; toDownloads: string;
  signOut: string; exam: string;
};

const en: ConnectionMessages = {
  strip: {
    offline: "No internet. Downloads still open.", unreachable: "Jinalya cannot be reached. We keep trying.",
    server: "Our server is resting. We keep trying.", back: "The internet is back.",
  },
  trouble: {
    offline: { title: "You’re not connected", body: "Turn on mobile data or Wi-Fi, then try again." },
    unreachable: { title: "We cannot reach Jinalya", body: "Your phone has a network, but nothing answers. Check if other websites open, then try again." },
    server: { title: "Our server is not answering", body: "Your internet is fine. Please try again in a few minutes." },
    slow: { title: "This is taking too long", body: "The internet is slow or keeps breaking. Move to a place with a better signal, then try again." },
    ended: { title: "Please sign in again", body: "Your login has ended. Sign in to see this." },
    denied: { title: "This is not open to your account", body: "Ask your Shivir team if you should be able to see it." },
    missing: { title: "This is no longer here", body: "It may have been removed or moved." },
    often: { title: "Too many tries", body: "Wait a minute, then try again." },
    broken: { title: "Something went wrong here", body: "It is not your fault. Please try again in a little while." },
  },
  unsaved: "{why} This is not saved yet. What you entered is still here, so try again when you are connected.",
  why: {
    offline: "You’re not connected.", unreachable: "Jinalya cannot be reached.", server: "Our server is not answering.", slow: "The internet is slow or was interrupted.",
  },
  retry: "Try again", trying: "Trying again...", toDownloads: "Open Downloads",
  signOut: "Signing out needs internet. To protect your books until then, remove them in Downloads.",
  exam: "The quiz clock keeps running on the server. Answers already sent are safe. We are connecting again.",
};

export const connectionMessages: Record<Locale, ConnectionMessages> = {
  en,
  hi: {
    strip: {
      offline: "इंटरनेट नहीं है। डाउनलोड फिर भी खुलेंगे।", unreachable: "जिनालय से जुड़ नहीं पा रहे। कोशिश जारी है।",
      server: "हमारा सर्वर अभी बंद है। कोशिश जारी है।", back: "इंटरनेट वापस आ गया।",
    },
    trouble: {
      offline: { title: "आप इंटरनेट से जुड़े नहीं हैं", body: "मोबाइल डेटा या Wi-Fi चालू करें, फिर दोबारा कोशिश करें।" },
      unreachable: { title: "जिनालय से जुड़ नहीं पा रहे", body: "फ़ोन में नेटवर्क है, पर कोई जवाब नहीं आ रहा। देखें कि दूसरी वेबसाइट खुलती है या नहीं, फिर कोशिश करें।" },
      server: { title: "हमारा सर्वर जवाब नहीं दे रहा", body: "आपका इंटरनेट ठीक है। कुछ मिनट बाद फिर कोशिश करें।" },
      slow: { title: "इसमें बहुत समय लग रहा है", body: "इंटरनेट धीमा है या बार-बार टूट रहा है। बेहतर सिग्नल वाली जगह जाकर फिर कोशिश करें।" },
      ended: { title: "कृपया फिर से लॉगिन करें", body: "आपका लॉगिन समाप्त हो गया है। इसे देखने के लिए लॉगिन करें।" },
      denied: { title: "यह आपके खाते के लिए खुला नहीं है", body: "अगर आपको यह दिखना चाहिए, तो शिविर की टीम से पूछें।" },
      missing: { title: "यह अब यहाँ नहीं है", body: "शायद इसे हटा दिया गया है या कहीं और रखा गया है।" },
      often: { title: "बहुत बार कोशिश हुई", body: "एक मिनट रुकें, फिर कोशिश करें।" },
      broken: { title: "यहाँ कुछ गड़बड़ हुई", body: "इसमें आपकी गलती नहीं है। थोड़ी देर बाद फिर कोशिश करें।" },
    },
    unsaved: "{why} यह अभी सहेजा नहीं गया है। आपका भरा हुआ सब यहीं है, इंटरनेट आने पर फिर कोशिश करें।",
    why: {
      offline: "आप इंटरनेट से जुड़े नहीं हैं।", unreachable: "जिनालय से जुड़ नहीं पा रहे।", server: "हमारा सर्वर जवाब नहीं दे रहा।", slow: "इंटरनेट धीमा है या बीच में टूट गया।",
    },
    retry: "फिर कोशिश करें", trying: "फिर कोशिश हो रही है...", toDownloads: "डाउनलोड खोलें",
    signOut: "लॉगआउट के लिए इंटरनेट चाहिए। तब तक अपनी पुस्तकें सुरक्षित रखने के लिए उन्हें डाउनलोड में जाकर हटा दें।",
    exam: "प्रश्नोत्तरी की घड़ी सर्वर पर चलती रहती है। भेजे हुए उत्तर सुरक्षित हैं। हम फिर से जुड़ रहे हैं।",
  },
  hinglish: {
    strip: {
      offline: "Internet nahi hai. Downloads phir bhi khulenge.", unreachable: "Jinalya se jud nahi pa rahe. Koshish jaari hai.",
      server: "Hamara server abhi band hai. Koshish jaari hai.", back: "Internet wapas aa gaya.",
    },
    trouble: {
      offline: { title: "Aap internet se jude nahi hain", body: "Mobile data ya Wi-Fi chalu karein, phir dobara koshish karein." },
      unreachable: { title: "Jinalya se jud nahi pa rahe", body: "Phone mein network hai, par koi jawab nahi aa raha. Dekhein ki doosri website khulti hai ya nahi, phir koshish karein." },
      server: { title: "Hamara server jawab nahi de raha", body: "Aapka internet theek hai. Kuch minute baad phir koshish karein." },
      slow: { title: "Ismein bahut samay lag raha hai", body: "Internet dheema hai ya baar-baar toot raha hai. Behtar signal wali jagah jaakar phir koshish karein." },
      ended: { title: "Kripya phir se sign in karein", body: "Aapka login khatam ho gaya hai. Ise dekhne ke liye sign in karein." },
      denied: { title: "Yeh aapke account ke liye khula nahi hai", body: "Agar aapko yeh dikhna chahiye, to Shivir ki team se poochein." },
      missing: { title: "Yeh ab yahan nahi hai", body: "Shayad ise hata diya gaya hai ya kahin aur rakha gaya hai." },
      often: { title: "Bahut baar koshish hui", body: "Ek minute rukein, phir koshish karein." },
      broken: { title: "Yahan kuch gadbad hui", body: "Ismein aapki galti nahi hai. Thodi der baad phir koshish karein." },
    },
    unsaved: "{why} Yeh abhi save nahi hua hai. Aapka bhara hua sab yahin hai, internet aane par phir koshish karein.",
    why: {
      offline: "Aap internet se jude nahi hain.", unreachable: "Jinalya se jud nahi pa rahe.", server: "Hamara server jawab nahi de raha.", slow: "Internet dheema hai ya beech mein toot gaya.",
    },
    retry: "Phir koshish karein", trying: "Phir koshish ho rahi hai...", toDownloads: "Downloads kholein",
    signOut: "Sign out ke liye internet chahiye. Tab tak apni books surakshit rakhne ke liye unhein Downloads mein jaakar hata dein.",
    exam: "Quiz ki ghadi server par chalti rehti hai. Bheje hue answers surakshit hain. Hum phir se jud rahe hain.",
  },
};
