import type { Locale } from "./messages";

const en = {
  place: {
    timesFor: "Times for {place}", here: "your location", pick: "Choose a city", pickHint: "The times are worked out for the city you choose.", use: "Use this city",
    problems: {
      blocked: "Location is blocked for this app. Allow it in your phone’s settings, or choose your city.",
      insecure: "Phones share a location only on a secure (https) address. Choose your city instead.",
      missing: "This device can’t share a location. Choose your city instead.",
      unavailable: "Your phone could not find where you are. Check that Location is on, or choose your city.",
      slow: "Finding your location took too long. Try again near a window, or choose your city.",
    },
  },
  permissions: {
    allow: "Allow", how: "How to allow", needed: "Allow {name}", again: "I have allowed it", askHint: "Your browser will ask you next. Choose “Allow”. {name} is used only while you use this.",
    blockedWhy: "It was refused earlier, so the browser no longer asks. You can turn it on again:", auto: "This closes by itself as soon as the permission is there.",
    steps: {
      android: ["Tap the icon on the left of the web address.", "Tap “Permissions” or “Site settings”.", "Turn on {name}."],
      androidApp: ["Press and hold the Jinalya icon on your home screen, then tap “App info”.", "Tap “Permissions” or “Site settings”.", "Turn on {name}, then come back here."],
      iphone: ["Tap the page button beside the web address, then “Website Settings”.", "Choose “Allow” for {name}.", "If it is not there, open the phone’s Settings, then Apps, then Safari.", "Come back and open this page again."],
      computer: ["Click the icon on the left of the web address.", "Turn on {name}, or choose “Allow”.", "Reload the page if the browser asks you to."],
    },
    names: { location: "Location", microphone: "Microphone", notifications: "Notifications" },
    instead: { location: "You can choose your city instead.", microphone: "You can type your question instead.", notifications: "All news also waits in the app, under the bell." },
    camera: { name: "Camera and photos", hint: "Nothing to allow here. Your phone’s own camera or gallery opens when you add a photo. If the camera does not open, choose a photo from the gallery.", instead: "If the camera did not open, choose a photo from the gallery." },
    storage: { name: "Storage for downloads", safe: "Your downloads are kept safely", maybe: "Works. If the phone runs out of space, the browser may clear downloads", none: "This browser does not store books. Open Jinalya in a normal window, not a private one, or read online" },
    why: { location: "For sunrise and pachkhan times where you are", microphone: "To ask a question by speaking", notifications: "For quizzes, notices and daily reminders" },
    states: { allowed: "Allowed", blocked: "Blocked", insecure: "Works only on a secure (https) address", missing: "Not available on this device" },
  },
};

export type PlaceMessages = typeof en;

export const placeMessages: Record<Locale, PlaceMessages> = {
  en,
  hi: {
    place: {
      timesFor: "{place} का समय", here: "आपकी जगह", pick: "शहर चुनें", pickHint: "समय आपके चुने हुए शहर के अनुसार निकाला जाएगा।", use: "यही शहर रखें",
      problems: {
        blocked: "इस ऐप के लिए लोकेशन बंद है। फ़ोन की सेटिंग में अनुमति दें या अपना शहर चुनें।",
        insecure: "फ़ोन केवल सुरक्षित (https) पते पर लोकेशन देता है। इसकी जगह अपना शहर चुनें।",
        missing: "यह डिवाइस लोकेशन नहीं दे सकता। इसकी जगह अपना शहर चुनें।",
        unavailable: "फ़ोन को आपकी जगह नहीं मिली। देखें कि लोकेशन चालू है, या अपना शहर चुनें।",
        slow: "जगह खोजने में ज़्यादा समय लगा। खिड़की के पास फिर कोशिश करें या अपना शहर चुनें।",
      },
    },
    permissions: {
      allow: "अनुमति दें", how: "अनुमति कैसे दें", needed: "{name} की अनुमति दें", again: "मैंने अनुमति दे दी", askHint: "अब ब्राउज़र पूछेगा। “अनुमति दें” या “Allow” चुनें। {name} का उपयोग केवल इसी काम के समय होता है।",
      blockedWhy: "पहले मना किया गया था, इसलिए ब्राउज़र अब दोबारा नहीं पूछता। इसे ऐसे फिर चालू करें:", auto: "अनुमति मिलते ही यह अपने आप बंद हो जाएगा।",
      steps: {
        android: ["वेब पते के बाईं ओर वाला चिह्न दबाएँ।", "“Permissions” या “Site settings” दबाएँ।", "{name} चालू करें।"],
        androidApp: ["होम स्क्रीन पर जिनालय का चिह्न दबाए रखें, फिर “App info” चुनें।", "“Permissions” या “Site settings” दबाएँ।", "{name} चालू करें और यहाँ लौटें।"],
        iphone: ["वेब पते के पास वाला बटन दबाएँ, फिर “Website Settings” चुनें।", "{name} के लिए “Allow” चुनें।", "वहाँ न दिखे तो फ़ोन की Settings में Apps, फिर Safari खोलें।", "लौटकर यह पेज फिर से खोलें।"],
        computer: ["वेब पते के बाईं ओर वाला चिह्न दबाएँ।", "{name} चालू करें, या “Allow” चुनें।", "ब्राउज़र कहे तो पेज फिर से लोड करें।"],
      },
      names: { location: "लोकेशन", microphone: "माइक", notifications: "सूचनाएँ" },
      instead: { location: "इसकी जगह अपना शहर चुन सकते हैं।", microphone: "इसकी जगह प्रश्न लिखकर पूछ सकते हैं।", notifications: "सारी सूचनाएँ ऐप में घंटी के नीचे भी मिलती हैं।" },
      camera: { name: "कैमरा और फ़ोटो", hint: "यहाँ कोई अनुमति नहीं देनी है। फ़ोटो लगाते समय फ़ोन का अपना कैमरा या गैलरी खुलती है। कैमरा न खुले तो गैलरी से फ़ोटो चुनें।", instead: "कैमरा न खुला हो तो गैलरी से फ़ोटो चुनें।" },
      storage: { name: "डाउनलोड की जगह", safe: "आपके डाउनलोड सुरक्षित रखे हैं", maybe: "चालू है। फ़ोन में जगह ख़त्म होने पर ब्राउज़र डाउनलोड हटा सकता है", none: "यह ब्राउज़र पुस्तकें नहीं रखता। जिनालय को प्राइवेट की जगह सामान्य विंडो में खोलें, या ऑनलाइन पढ़ें" },
      why: { location: "आपकी जगह के सूर्योदय और पच्चक्खाण के समय के लिए", microphone: "बोलकर प्रश्न पूछने के लिए", notifications: "प्रश्नोत्तरी, सूचना और रोज़ की याद के लिए" },
      states: { allowed: "अनुमति है", blocked: "बंद है", insecure: "केवल सुरक्षित (https) पते पर काम करता है", missing: "इस डिवाइस पर उपलब्ध नहीं है" },
    },
  },
  hinglish: {
    place: {
      timesFor: "{place} ka samay", here: "Aapki jagah", pick: "City chunein", pickHint: "Samay aapki chuni hui city ke hisaab se nikalega.", use: "Yahi city rakhein",
      problems: {
        blocked: "Is app ke liye location band hai. Phone settings mein allow karein, ya apni city chunein.",
        insecure: "Phone sirf secure (https) address par location deta hai. Iski jagah apni city chunein.",
        missing: "Yeh device location nahi de sakta. Iski jagah apni city chunein.",
        unavailable: "Phone ko aapki jagah nahi mili. Dekhein ki Location on hai, ya apni city chunein.",
        slow: "Location dhoondhne mein zyada samay laga. Khidki ke paas dobara try karein, ya apni city chunein.",
      },
    },
    permissions: {
      allow: "Allow karein", how: "Allow kaise karein", needed: "{name} allow karein", again: "Maine allow kar diya", askHint: "Ab browser poochega. “Allow” chunein. {name} sirf isi kaam ke samay use hota hai.",
      blockedWhy: "Pehle mana kiya gaya tha, isliye browser ab dobara nahi poochta. Ise aise phir chalu karein:", auto: "Permission milte hi yeh apne aap band ho jayega.",
      steps: {
        android: ["Web address ke left wala icon dabayein.", "“Permissions” ya “Site settings” dabayein.", "{name} chalu karein."],
        androidApp: ["Home screen par Jinalya ka icon dabaye rakhein, phir “App info” chunein.", "“Permissions” ya “Site settings” dabayein.", "{name} chalu karein aur yahan wapas aayein."],
        iphone: ["Web address ke paas wala button dabayein, phir “Website Settings” chunein.", "{name} ke liye “Allow” chunein.", "Wahan na dikhe to phone ki Settings mein Apps, phir Safari kholein.", "Wapas aakar yeh page phir se kholein."],
        computer: ["Web address ke left wala icon dabayein.", "{name} chalu karein, ya “Allow” chunein.", "Browser kahe to page reload karein."],
      },
      names: { location: "Location", microphone: "Mic", notifications: "Notifications" },
      instead: { location: "Iski jagah apni city chun sakte hain.", microphone: "Iski jagah sawaal likhkar pooch sakte hain.", notifications: "Saari soochnayein app mein ghanti ke neeche bhi milti hain." },
      camera: { name: "Camera aur photo", hint: "Yahan koi permission nahi deni hai. Photo lagate samay phone ka apna camera ya gallery khulti hai. Camera na khule to gallery se photo chunein.", instead: "Camera na khula ho to gallery se photo chunein." },
      storage: { name: "Downloads ki jagah", safe: "Aapke downloads surakshit rakhe hain", maybe: "Chalu hai. Phone mein jagah khatm hone par browser downloads hata sakta hai", none: "Yeh browser books nahi rakhta. Jinalya ko private ki jagah normal window mein kholein, ya online padhein" },
      why: { location: "Aapki jagah ke sunrise aur pachkhan ke samay ke liye", microphone: "Bolkar sawaal poochne ke liye", notifications: "Quiz, notice aur roz ki yaad ke liye" },
      states: { allowed: "Allowed hai", blocked: "Band hai", insecure: "Sirf secure (https) address par chalta hai", missing: "Is device par available nahi hai" },
    },
  },
};
