import type { Locale } from "./messages";

// Covers, the shelf, and Downloads: the books stored on the phone.
const en = {
  continue: "Continue reading", of: "{page} of {total}", about: "About {title}", shelf: "All books and videos",
  download: "Download", downloadHint: "Opens without internet. {size}", downloadOne: "Download {title}", state: "Download of {title}: {state}",
  waiting: "Getting ready...", busy: "Downloading, {percent}%", cancel: "Cancel", again: "Try again",
  done: "Downloaded", doneHint: "Opens without internet. {size}", update: "Update available", updateHint: "The library has a new edition. {size}", updateNow: "Update",
  remove: "Remove download", removeOne: "Remove the download of {title}", removeOffline: "Remove “{title}”? You need internet to download it again.",
  problems: {
    short: "This phone does not have enough free space. This book needs {size}. Free some space and try again.",
    failed: "The download did not finish. Nothing was stored. Please try again.",
    lost: "The connection broke at {percent}%. It goes on by itself when the internet is back.",
    blocked: "This browser does not let the app store books. A private window or blocked storage can cause this. Open Jinalya in a normal window, or read the book online.",
    gone: "The library does not give this book any more. Refresh the library.",
    damaged: "The stored copy was damaged, so it was removed. Download it again.",
  },
  tabs: { label: "Library pages", library: "All books", downloads: "Downloads" },
  storage: {
    heading: "Downloads", total: "Space used: {size}",
    hint: "These open without internet, only in your account. Signing out removes them.",
    emptyTitle: "No downloads yet", empty: "Tap the arrow on a book’s cover. It is then stored here and opens without internet.", browse: "See all books",
    removeAll: "Remove all", confirm: "Remove all downloads from this phone? The books stay in the library.",
    withdrawn: "No longer open to you, so removed from this phone: {titles}", noted: "OK",
    away: "The library needs internet. Your downloads are ready to read.",
  },
  offline: {
    heading: "Without internet", known: "Your downloads are ready to read.", days: "They open for {days} more days without internet. Connect once and the days start again.",
    expired: "To protect them, downloads open for {days} days without internet. Connect and sign in to read them again.",
    nobody: "Connect to the internet to sign in. Until then you can use these.", more: "Also works without internet",
    guest: "Counts made here are not added to your account.", retry: "Connect again",
  },
};

type OfflineMessages = typeof en;

export const offlineMessages: Record<Locale, OfflineMessages> = {
  en,
  hi: {
    continue: "आगे पढ़ें", of: "{page} / {total}", about: "{title} के बारे में", shelf: "सभी पुस्तकें और वीडियो",
    download: "डाउनलोड करें", downloadHint: "बिना इंटरनेट के खुलेगी। {size}", downloadOne: "{title} डाउनलोड करें", state: "{title} का डाउनलोड: {state}",
    waiting: "तैयारी हो रही है...", busy: "डाउनलोड हो रही है, {percent}%", cancel: "रद्द करें", again: "फिर कोशिश करें",
    done: "डाउनलोड हो गई", doneHint: "बिना इंटरनेट के खुलती है। {size}", update: "नया संस्करण आया है", updateHint: "पुस्तकालय में इसका नया संस्करण है। {size}", updateNow: "अपडेट करें",
    remove: "डाउनलोड हटाएँ", removeOne: "{title} का डाउनलोड हटाएँ", removeOffline: "“{title}” हटाएँ? दोबारा डाउनलोड करने के लिए इंटरनेट चाहिए होगा।",
    problems: {
      short: "इस फ़ोन में जगह कम है। इस पुस्तक को {size} चाहिए। थोड़ी जगह खाली करके फिर कोशिश करें।",
      failed: "डाउनलोड पूरा नहीं हुआ। फ़ोन में कुछ नहीं रखा गया। फिर कोशिश करें।",
      lost: "{percent}% पर इंटरनेट टूट गया। इंटरनेट आते ही यह अपने आप आगे बढ़ेगा।",
      blocked: "यह ब्राउज़र पुस्तकें रखने नहीं दे रहा। प्राइवेट विंडो या बंद स्टोरेज से ऐसा होता है। जिनालय को सामान्य विंडो में खोलें, या पुस्तक ऑनलाइन पढ़ें।",
      gone: "पुस्तकालय अब यह पुस्तक नहीं दे रहा। पुस्तकालय फिर से खोलें।",
      damaged: "रखी हुई प्रति खराब हो गई थी, इसलिए हटा दी गई। इसे फिर से डाउनलोड करें।",
    },
    tabs: { label: "पुस्तकालय के पेज", library: "सभी पुस्तकें", downloads: "डाउनलोड" },
    storage: {
      heading: "डाउनलोड", total: "जगह ली: {size}",
      hint: "ये बिना इंटरनेट के, केवल आपके खाते में खुलती हैं। लॉगआउट करने पर हट जाती हैं।",
      emptyTitle: "अभी कोई डाउनलोड नहीं है", empty: "पुस्तक के आवरण पर बने तीर को दबाएँ। पुस्तक यहाँ आ जाएगी और बिना इंटरनेट के खुलेगी।", browse: "सभी पुस्तकें देखें",
      removeAll: "सब हटाएँ", confirm: "इस फ़ोन से सभी डाउनलोड हटाएँ? पुस्तकें पुस्तकालय में बनी रहेंगी।",
      withdrawn: "ये अब आपके लिए खुली नहीं हैं, इसलिए फ़ोन से हटा दी गईं: {titles}", noted: "ठीक है",
      away: "पुस्तकालय के लिए इंटरनेट चाहिए। आपके डाउनलोड पढ़ने के लिए तैयार हैं।",
    },
    offline: {
      heading: "बिना इंटरनेट के", known: "आपके डाउनलोड पढ़ने के लिए तैयार हैं।", days: "बिना इंटरनेट के ये अभी {days} दिन और खुलेंगे। एक बार जुड़ते ही दिन फिर से शुरू हो जाएँगे।",
      expired: "सुरक्षा के लिए डाउनलोड बिना इंटरनेट के {days} दिन तक खुलते हैं। इन्हें फिर पढ़ने के लिए इंटरनेट से जुड़कर लॉगिन करें।",
      nobody: "लॉगिन के लिए इंटरनेट से जुड़ें। तब तक आप ये इस्तेमाल कर सकते हैं।", more: "यह भी बिना इंटरनेट के चलता है",
      guest: "यहाँ की गिनती आपके खाते में नहीं जुड़ेगी।", retry: "फिर से जुड़ें",
    },
  },
  hinglish: {
    continue: "Aage padhein", of: "{page} / {total}", about: "{title} ke baare mein", shelf: "Saari books aur videos",
    download: "Download karein", downloadHint: "Bina internet ke khulegi. {size}", downloadOne: "{title} download karein", state: "{title} ka download: {state}",
    waiting: "Taiyaari ho rahi hai...", busy: "Download ho rahi hai, {percent}%", cancel: "Cancel karein", again: "Phir koshish karein",
    done: "Download ho gayi", doneHint: "Bina internet ke khulti hai. {size}", update: "Naya edition aaya hai", updateHint: "Library mein iska naya edition hai. {size}", updateNow: "Update karein",
    remove: "Download hatayein", removeOne: "{title} ka download hatayein", removeOffline: "“{title}” hatayein? Dobara download karne ke liye internet chahiye hoga.",
    problems: {
      short: "Is phone mein jagah kam hai. Is book ko {size} chahiye. Thodi jagah khaali karke phir koshish karein.",
      failed: "Download poora nahi hua. Phone mein kuch nahi rakha gaya. Phir koshish karein.",
      lost: "{percent}% par internet toot gaya. Internet aate hi yeh apne aap aage badhega.",
      blocked: "Yeh browser books rakhne nahi de raha. Private window ya band storage se aisa hota hai. Jinalya ko normal window mein kholein, ya book online padhein.",
      gone: "Library ab yeh book nahi de rahi. Library phir se kholein.",
      damaged: "Rakhi hui copy kharab ho gayi thi, isliye hata di gayi. Ise phir se download karein.",
    },
    tabs: { label: "Library ke pages", library: "Saari books", downloads: "Downloads" },
    storage: {
      heading: "Downloads", total: "Jagah li: {size}",
      hint: "Yeh bina internet ke, sirf aapke account mein khulti hain. Sign out karne par hat jaati hain.",
      emptyTitle: "Abhi koi download nahi hai", empty: "Book ke cover par bane arrow ko dabayein. Book yahan aa jayegi aur bina internet ke khulegi.", browse: "Saari books dekhein",
      removeAll: "Sab hatayein", confirm: "Is phone se saare downloads hatayein? Books library mein bani rahengi.",
      withdrawn: "Yeh ab aapke liye khuli nahi hain, isliye phone se hata di gayin: {titles}", noted: "Theek hai",
      away: "Library ke liye internet chahiye. Aapke downloads padhne ke liye taiyaar hain.",
    },
    offline: {
      heading: "Bina internet ke", known: "Aapke downloads padhne ke liye taiyaar hain.", days: "Bina internet ke yeh abhi {days} din aur khulenge. Ek baar judte hi din phir se shuru ho jayenge.",
      expired: "Suraksha ke liye downloads bina internet ke {days} din tak khulte hain. Inhein phir padhne ke liye internet se judkar sign in karein.",
      nobody: "Sign in ke liye internet se judein. Tab tak aap yeh use kar sakte hain.", more: "Yeh bhi bina internet ke chalta hai",
      guest: "Yahan ki ginti aapke account mein nahi judegi.", retry: "Phir se judein",
    },
  },
};
