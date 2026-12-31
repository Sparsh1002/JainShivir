import type { Locale } from "./messages";

const en = {
  open: "Send feedback", hint: "Report a problem or share an idea",
  category: "What is it about?",
  categories: { broken: "Something is not working", idea: "Idea", content: "Content or translation is wrong", sound: "Sound or voice", account: "Account or login", other: "Other" },
  message: "Describe it", placeholder: "What happened, and what did you expect?",
  secrets: "Please do not write passwords or codes.", left: "{count} left", over: "{count} too many",
  sent: "Sent along: your name, app version, page, phone or web, language, and light or dark. No chat, location, or pictures.",
  sentError: "Sent along: your name, app version, page, phone or web, language, light or dark, and the number of the last error. No chat, location, or pictures.",
  submit: "Submit", sending: "Sending…", again: "Try again",
  problems: {
    category: "Choose what it is about.", short: "Write a little more, at least 10 characters.", long: "Shorten the text to 1000 characters.",
    often: "You have sent 5 messages in the last hour. Your text stays here, so you can send it later.", refused: "This text could not be accepted. Change it a little and try again.",
    failed: "It could not be sent. Your text is still here, so try again.",
  },
  thanks: "Thank you!", thanksText: "Your message has reached us. It helps make the app better for everyone.", done: "Done",
  // Words for dates, filters, and pages are the same as in the audit log: activity-messages.ts.
  list: {
    heading: "Feedback", intro: "What people wrote from their profile, newest first. Only super admins can see this. Messages are deleted after a year.",
    searchHint: "Words in the message, name, version, or request number",
    category: "Category", screen: "Page", device: "Phone or web", language: "Language", look: "Look", appVersion: "App version", request: "Request number",
    // For the copy of a person's details in their profile.
    version: "Version {version}", statuses: { new: "New", seen: "Seen", done: "Done" },
    anyCategory: "All categories", anyScreen: "All pages", anyDevice: "Phone and web", anyLanguage: "All languages",
    screens: { start: "Sign-in", privacy: "Privacy", terms: "Terms", delete_account: "Delete account", feedback: "Feedback" },
    phone: "Phone", web: "Web", light: "Light", dark: "Dark", more: "Read the whole message", less: "Show less",
    none: "No one has sent feedback yet.", download: "Download for Excel", file: "Feedback", failed: "The messages could not be loaded.", unavailable: "That did not work. Please try again.",
  },
};

type FeedbackMessages = typeof en;

export const feedbackMessages: Record<Locale, FeedbackMessages> = {
  en,
  hi: {
    open: "सुझाव या समस्या बताएँ", hint: "जो ठीक न लगे या बेहतर हो सके, हमें लिखें",
    category: "यह किस बारे में है?",
    categories: { broken: "कुछ काम नहीं कर रहा", idea: "सुझाव", content: "सामग्री या अनुवाद गलत है", sound: "ध्वनि या आवाज़", account: "खाता या लॉगिन", other: "कुछ और" },
    message: "विस्तार से बताएँ", placeholder: "क्या हुआ, और क्या होना चाहिए था?",
    secrets: "कृपया पासवर्ड या कोड न लिखें।", left: "{count} बाकी", over: "{count} ज़्यादा",
    sent: "साथ में भेजा जाता है: आपका नाम, ऐप का संस्करण, पेज, फ़ोन या वेब, भाषा और हल्का या गहरा रूप। चैट, स्थान या तस्वीरें नहीं।",
    sentError: "साथ में भेजा जाता है: आपका नाम, ऐप का संस्करण, पेज, फ़ोन या वेब, भाषा, हल्का या गहरा रूप और पिछली गड़बड़ी की संख्या। चैट, स्थान या तस्वीरें नहीं।",
    submit: "भेजें", sending: "भेजा जा रहा है…", again: "फिर कोशिश करें",
    problems: {
      category: "चुनें कि यह किस बारे में है।", short: "थोड़ा और लिखें, कम से कम 10 अक्षर।", long: "इसे 1000 अक्षरों तक छोटा करें।",
      often: "आपने पिछले एक घंटे में 5 संदेश भेजे हैं। आपका लिखा हुआ यहीं रहेगा, इसे बाद में भेजें।", refused: "यह लिखा हुआ स्वीकार नहीं हो पाया। इसे थोड़ा बदलकर फिर कोशिश करें।",
      failed: "यह भेजा नहीं जा सका। आपका लिखा हुआ यहीं है, फिर कोशिश करें।",
    },
    thanks: "धन्यवाद!", thanksText: "आपका संदेश हम तक पहुँच गया है। इससे ऐप सबके लिए बेहतर बनता है।", done: "ठीक है",
    list: {
      heading: "सुझाव और समस्याएँ", intro: "लोगों ने अपनी प्रोफ़ाइल से जो लिखा, नया सबसे ऊपर। इसे केवल मुख्य एडमिन देख सकते हैं। संदेश एक साल बाद मिट जाते हैं।",
      searchHint: "संदेश के शब्द, नाम, संस्करण या अनुरोध संख्या",
      category: "विषय", screen: "पेज", device: "फ़ोन या वेब", language: "भाषा", look: "रूप", appVersion: "ऐप का संस्करण", request: "अनुरोध संख्या",
      version: "संस्करण {version}", statuses: { new: "नया", seen: "देखा गया", done: "पूरा हुआ" },
      anyCategory: "सभी विषय", anyScreen: "सभी पेज", anyDevice: "फ़ोन और वेब", anyLanguage: "सभी भाषाएँ",
      screens: { start: "लॉगिन", privacy: "गोपनीयता", terms: "शर्तें", delete_account: "खाता हटाना", feedback: "सुझाव और समस्याएँ" },
      phone: "फ़ोन", web: "वेब", light: "हल्का", dark: "गहरा", more: "पूरा संदेश पढ़ें", less: "कम दिखाएँ",
      none: "अभी किसी ने सुझाव या समस्या नहीं भेजी है।", download: "Excel के लिए डाउनलोड करें", file: "सुझाव और समस्याएँ", failed: "संदेश लोड नहीं हो पाए।", unavailable: "यह नहीं हो पाया। फिर कोशिश करें।",
    },
  },
  hinglish: {
    open: "Sujhav ya samasya batayein", hint: "Jo theek na lage ya behtar ho sake, humein likhein",
    category: "Yeh kis baare mein hai?",
    categories: { broken: "Kuch kaam nahi kar raha", idea: "Sujhav", content: "Content ya translation galat hai", sound: "Sound ya awaaz", account: "Account ya login", other: "Kuch aur" },
    message: "Detail mein batayein", placeholder: "Kya hua, aur kya hona chahiye tha?",
    secrets: "Kripya password ya code na likhein.", left: "{count} baaki", over: "{count} zyada",
    sent: "Saath mein bheja jaata hai: aapka naam, app version, page, phone ya web, bhasha aur light ya dark. Chat, location ya photos nahi.",
    sentError: "Saath mein bheja jaata hai: aapka naam, app version, page, phone ya web, bhasha, light ya dark aur pichhli error ka number. Chat, location ya photos nahi.",
    submit: "Bhejein", sending: "Bheja ja raha hai…", again: "Phir koshish karein",
    problems: {
      category: "Chunein ki yeh kis baare mein hai.", short: "Thoda aur likhein, kam se kam 10 akshar.", long: "Ise 1000 akshar tak chhota karein.",
      often: "Aapne pichhle ek ghante mein 5 message bheje hain. Aapka likha hua yahin rahega, ise baad mein bhejein.", refused: "Yeh text accept nahi ho paaya. Ise thoda badalkar phir koshish karein.",
      failed: "Yeh bheja nahi ja saka. Aapka likha hua yahin hai, phir koshish karein.",
    },
    thanks: "Dhanyavaad!", thanksText: "Aapka message hum tak pahunch gaya hai. Isse app sabke liye behtar banta hai.", done: "Theek hai",
    list: {
      heading: "Feedback", intro: "Logon ne apni profile se jo likha, naya sabse upar. Ise sirf super admin dekh sakte hain. Messages ek saal baad delete ho jaate hain.",
      searchHint: "Message ke shabd, naam, version ya request number",
      category: "Vishay", screen: "Page", device: "Phone ya web", language: "Bhasha", look: "Look", appVersion: "App version", request: "Request number",
      version: "Version {version}", statuses: { new: "Naya", seen: "Dekha gaya", done: "Poora hua" },
      anyCategory: "Sabhi vishay", anyScreen: "Sabhi pages", anyDevice: "Phone aur web", anyLanguage: "Sabhi bhashayein",
      screens: { start: "Sign-in", privacy: "Privacy", terms: "Terms", delete_account: "Account delete", feedback: "Feedback" },
      phone: "Phone", web: "Web", light: "Light", dark: "Dark", more: "Poora message padhein", less: "Kam dikhayein",
      none: "Abhi kisi ne feedback nahi bheja hai.", download: "Excel ke liye download karein", file: "Feedback", failed: "Messages load nahi ho paaye.", unavailable: "Yeh nahi ho paaya. Phir koshish karein.",
    },
  },
};
