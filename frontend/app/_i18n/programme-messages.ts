import type { Locale } from "./messages";

const en = {
  heading: "Programme", choose: "Choose a day", shivir: "Shivir", now: "Now", next: "Next", until: "to {time}",
  line: { next: "Next: {title}, {time}", now: "Now: {title}", open: "Open the programme" },
  none: "The programme has not been added yet.", noneToday: "Nothing is planned for this day.", noneStaff: "Add the first item, and everyone in this Shivir can see it.",
  add: "Add to programme", edit: "Change item", remove: "Delete", removeConfirm: "Delete “{title}” from the programme?", save: "Save",
  date: "Date", starts: "Starts at", ends: "Ends at (optional)", title: "What is happening", titleHint: "For example: Pravachan", note: "Place or note (optional)", noteHint: "For example: Main hall",
  zone: "Times are Indian time.",
  copy: "Copy this day", copyTo: "Copy to", copyHint: "Items from {day} are added to the other day. What is already there stays.",
  saved: "The programme is saved.", removed: "The item is deleted.", copied: "Copied: {count}", copiedNone: "That day already has all of these items.",
  problems: {
    invalid: "Check the date and times. The end must be after the start.", exists: "This day already has an item with this name and start time.",
    day_full: "A day can have up to 40 items.", too_many_days: "A Shivir can have a programme for up to 60 days.", not_found: "This item or your access has changed. Close this and look again.",
  },
};

export type ProgrammeMessages = typeof en;

export const programmeMessages: Record<Locale, ProgrammeMessages> = {
  en,
  hi: {
    heading: "कार्यक्रम", choose: "दिन चुनें", shivir: "शिविर", now: "अभी", next: "आगे", until: "{time} तक",
    line: { next: "आगे: {title}, {time}", now: "अभी: {title}", open: "कार्यक्रम देखें" },
    none: "कार्यक्रम अभी नहीं जोड़ा गया है।", noneToday: "इस दिन के लिए कुछ तय नहीं है।", noneStaff: "पहला कार्यक्रम जोड़ें। वह शिविर के सभी लोगों को दिखेगा।",
    add: "कार्यक्रम जोड़ें", edit: "कार्यक्रम बदलें", remove: "मिटाएँ", removeConfirm: "कार्यक्रम से “{title}” मिटाएँ?", save: "सहेजें",
    date: "तारीख", starts: "शुरू होने का समय", ends: "खत्म होने का समय (वैकल्पिक)", title: "क्या होगा", titleHint: "जैसे: प्रवचन", note: "जगह या सूचना (वैकल्पिक)", noteHint: "जैसे: मुख्य हॉल",
    zone: "सभी समय भारतीय समय के अनुसार हैं।",
    copy: "यह दिन कॉपी करें", copyTo: "किस दिन के लिए", copyHint: "{day} के कार्यक्रम दूसरे दिन में जुड़ जाएँगे। जो वहाँ पहले से है, वह बना रहेगा।",
    saved: "कार्यक्रम सहेज लिया गया।", removed: "कार्यक्रम मिटा दिया गया।", copied: "कॉपी हुए: {count}", copiedNone: "उस दिन में ये सभी कार्यक्रम पहले से हैं।",
    problems: {
      invalid: "तारीख और समय जाँचें। खत्म होने का समय शुरू होने के बाद का हो।", exists: "इस दिन इसी नाम और समय का कार्यक्रम पहले से है।",
      day_full: "एक दिन में 40 तक कार्यक्रम हो सकते हैं।", too_many_days: "एक शिविर में 60 दिन तक के कार्यक्रम हो सकते हैं।", not_found: "यह कार्यक्रम या आपकी अनुमति बदल गई है। इसे बंद करके फिर देखें।",
    },
  },
  hinglish: {
    heading: "Programme", choose: "Din chunein", shivir: "Shivir", now: "Abhi", next: "Aage", until: "{time} tak",
    line: { next: "Aage: {title}, {time}", now: "Abhi: {title}", open: "Programme dekhein" },
    none: "Programme abhi nahi joda gaya hai.", noneToday: "Is din ke liye kuch tay nahi hai.", noneStaff: "Pehla item jodein. Woh Shivir ke sabhi logon ko dikhega.",
    add: "Programme mein jodein", edit: "Item badlein", remove: "Delete karein", removeConfirm: "Programme se “{title}” delete karein?", save: "Save karein",
    date: "Tareekh", starts: "Shuru hone ka time", ends: "Khatam hone ka time (optional)", title: "Kya hoga", titleHint: "Jaise: Pravachan", note: "Jagah ya note (optional)", noteHint: "Jaise: Main hall",
    zone: "Sabhi time Indian time ke hisaab se hain.",
    copy: "Yeh din copy karein", copyTo: "Kis din ke liye", copyHint: "{day} ke items doosre din mein jud jayenge. Jo wahan pehle se hai, woh rahega.",
    saved: "Programme save ho gaya.", removed: "Item delete ho gaya.", copied: "Copy hue: {count}", copiedNone: "Us din mein yeh sabhi items pehle se hain.",
    problems: {
      invalid: "Tareekh aur time check karein. Khatam hone ka time shuru hone ke baad ka ho.", exists: "Is din isi naam aur time ka item pehle se hai.",
      day_full: "Ek din mein 40 tak items ho sakte hain.", too_many_days: "Ek Shivir mein 60 din tak ka programme ho sakta hai.", not_found: "Yeh item ya aapka access badal gaya hai. Ise band karke phir dekhein.",
    },
  },
};
