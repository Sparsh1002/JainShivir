import type { Locale } from "./messages";

const en = {
  gatha: { heading: "Today’s verse", listen: "Listen", stop: "Stop", share: "Share", copied: "Copied", next: "Another verse", ask: "Learn more", picture: "Picture" },
  picture: { heading: "Verse picture", close: "Close", color: "Colour", colors: { home: "Orange", staff: "Purple", library: "Blue", shivir: "Green", night: "Night" }, person: "Show my avatar", personHint: "Your avatar with joined hands", share: "Share", save: "Save", failed: "The picture could not be made. Please try again." },
  background: { heading: "Moving background", choices: { page: "Different on each page", petals: "Petals", leaves: "Leaves", stars: "Stars", off: "None" } },
  sadhana: {
    heading: "Today’s sadhana", intro: "Tap what you have done. Only you see this.", progress: "{done} of {total}", complete: "All done for today. Anumodana!", week: "Last 7 days",
    more: "Month and my list", month: "My sadhana", close: "Close", earlier: "Earlier month", later: "Later month", monthSum: "Sadhana on {some} days. Everything done on {full}.", choose: "What is on my list", own: "Add your own niyam", ownExample: "For example: no sweets today", add: "Add", remove: "Remove {name}", stays: "Saved with your account so it follows you. Nobody else can see it.",
    items: { navkar: "Navkar jaap", navkarsi: "Navkarsi", samayik: "Samayik", swadhyay: "Swadhyay", chauvihar: "Chauvihar", pratikraman: "Pratikraman" },
    tap: { heading: "My tapasya", today: "Today’s tapasya", day: "Tapasya on {date}", open: "Month and past days", noted: "Noted: {name}", removed: "Removed: {name}", undo: "Undo", empty: "nothing noted", pick: "Choose a day to add or change its tapasya.", totals: "Days in {month}", none: "Nothing noted in this month.", stays: "Saved with your account so it follows you. Nobody else can see it. A child’s Daily Tap is kept separately.", children: "Children: fast only with your parents’ permission.", items: { ekasana: "Ekasana", ayambil: "Ayambil", upvas: "Upvas" } },
  },
  home: { heading: "What Home shows", hint: "Switch off what you do not use.", first: "Page that opens first", pages: { home: "Home", quizzes: "Quizzes", library: "Library", guide: "Ask {Sadhu|Sadhvi} ji" }, cards: { shelf: "Library", gatha: "Today’s verse", sadhana: "Sadhana", sun: "Pachkhan times", jaap: "Navkar jaap", samayik: "Samayik", vows: "Five vows" } },
  voice: { auto: "Automatic (like {Sadhu|Sadhvi} ji)", woman: "Woman’s voice", man: "Man’s voice", device: "On this device: {name}", speed: "Reading speed", speeds: { slow: "Slow", normal: "Normal", fast: "Fast" }, tanpura: { label: "Tanpura under verses", hint: "A soft drone while a verse is recited" } },
  install: { label: "Install the app", share: "In Safari, tap Share, then “Add to Home Screen”", button: "Install" },
  bell: { settings: "Daily reminders and notifications", close: "Close" },
};

export type DailyMessages = typeof en;

export const dailyMessages: Record<Locale, DailyMessages> = {
  en,
  hi: {
    gatha: { heading: "आज की गाथा", listen: "सुनें", stop: "रोकें", share: "भेजें", copied: "कॉपी हो गया", next: "दूसरी गाथा", ask: "और जानें", picture: "तस्वीर बनाएँ" },
    picture: { heading: "गाथा की तस्वीर", close: "बंद करें", color: "रंग", colors: { home: "नारंगी", staff: "बैंगनी", library: "नीला", shivir: "हरा", night: "रात" }, person: "मेरा अवतार दिखाएँ", personHint: "हाथ जोड़े हुए आपका अवतार", share: "भेजें", save: "सेव करें", failed: "तस्वीर नहीं बन पाई। फिर कोशिश करें।" },
    background: { heading: "चलती पृष्ठभूमि", choices: { page: "हर पेज पर अलग", petals: "पंखुड़ियाँ", leaves: "पत्ते", stars: "तारे", off: "कुछ नहीं" } },
    sadhana: {
      heading: "आज की साधना", intro: "जो हो गया, उस पर दबाएँ। यह केवल आपको दिखता है।", progress: "{total} में से {done}", complete: "आज की साधना पूरी हुई। अनुमोदना!", week: "पिछले 7 दिन",
      more: "पूरा महीना और मेरी सूची", month: "मेरी साधना", close: "बंद करें", earlier: "पिछला महीना", later: "अगला महीना", monthSum: "{some} दिन साधना हुई, {full} दिन पूरी सूची।", choose: "मेरी सूची में क्या रहे", own: "अपना नियम जोड़ें", ownExample: "जैसे: आज मिठाई का त्याग", add: "जोड़ें", remove: "{name} हटाएँ", stays: "यह आपके खाते में सहेजी जाती है, ताकि हर डिवाइस पर रहे। इसे कोई और नहीं देख सकता।",
      items: { navkar: "नवकार जाप", navkarsi: "नवकारसी", samayik: "सामायिक", swadhyay: "स्वाध्याय", chauvihar: "चौविहार", pratikraman: "प्रतिक्रमण" },
      tap: { heading: "मेरी तपस्या", today: "आज का तप", day: "{date} का तप", open: "पूरा महीना और पुराने दिन", noted: "दर्ज किया: {name}", removed: "हटाया: {name}", undo: "वापस लें", empty: "कुछ दर्ज नहीं", pick: "तप जोड़ने या बदलने के लिए कोई दिन चुनें।", totals: "{month} में कितने दिन", none: "इस महीने में कुछ दर्ज नहीं है।", stays: "यह आपके खाते में सहेजा जाता है, ताकि हर डिवाइस पर रहे। इसे कोई और नहीं देख सकता। बच्चों का दैनिक तप इससे अलग है।", children: "बच्चे माता-पिता की अनुमति से ही उपवास करें।", items: { ekasana: "एकासन", ayambil: "आयंबिल", upvas: "उपवास" } },
    },
    home: { heading: "होम पर क्या दिखे", hint: "जो काम का न हो, उसे हटा दें।", first: "सबसे पहले कौन सा पेज खुले", pages: { home: "होम", quizzes: "प्रश्नोत्तरी", library: "पुस्तकालय", guide: "{साधु|साध्वी} जी से पूछें" }, cards: { shelf: "पुस्तकालय", gatha: "आज की गाथा", sadhana: "साधना", sun: "पच्चक्खाण का समय", jaap: "नवकार जाप", samayik: "सामायिक", vows: "पाँच व्रत" } },
    voice: { auto: "अपने आप ({साधु|साध्वी} जी जैसी)", woman: "महिला की आवाज़", man: "पुरुष की आवाज़", device: "इस फ़ोन की आवाज़: {name}", speed: "पढ़ने की गति", speeds: { slow: "धीरे", normal: "सामान्य", fast: "तेज़" }, tanpura: { label: "गाथा के साथ तानपुरा", hint: "गाथा सुनते समय हल्का सुर" } },
    install: { label: "ऐप इंस्टॉल करें", share: "Safari में ‘शेयर’ दबाएँ, फिर ‘होम स्क्रीन में जोड़ें’", button: "इंस्टॉल करें" },
    bell: { settings: "रोज़ याद दिलाने की सेटिंग", close: "बंद करें" },
  },
  hinglish: {
    gatha: { heading: "Aaj ki gatha", listen: "Sunein", stop: "Rokein", share: "Share karein", copied: "Copy ho gaya", next: "Doosri gatha", ask: "Aur jaanein", picture: "Tasveer banayein" },
    picture: { heading: "Gatha ki tasveer", close: "Band karein", color: "Rang", colors: { home: "Orange", staff: "Purple", library: "Blue", shivir: "Green", night: "Raat" }, person: "Mera avatar dikhayein", personHint: "Haath jode hue aapka avatar", share: "Share karein", save: "Save karein", failed: "Tasveer nahi ban paayi. Phir koshish karein." },
    background: { heading: "Chalta background", choices: { page: "Har page par alag", petals: "Pankhudiyan", leaves: "Patte", stars: "Taare", off: "Kuch nahi" } },
    sadhana: {
      heading: "Aaj ki sadhana", intro: "Jo ho gaya, us par tap karein. Yeh sirf aapko dikhta hai.", progress: "{total} mein se {done}", complete: "Aaj ki sadhana poori hui. Anumodana!", week: "Pichhle 7 din",
      more: "Poora mahina aur meri list", month: "Meri sadhana", close: "Band karein", earlier: "Pichhla mahina", later: "Agla mahina", monthSum: "{some} din sadhana hui, {full} din poori list.", choose: "Meri list mein kya rahe", own: "Apna niyam jodein", ownExample: "Jaise: aaj mithai ka tyaag", add: "Jodein", remove: "{name} hatayein", stays: "Yeh aapke account mein save hoti hai, taaki har device par rahe. Ise koi aur nahi dekh sakta.",
      items: { navkar: "Navkar jaap", navkarsi: "Navkarsi", samayik: "Samayik", swadhyay: "Swadhyay", chauvihar: "Chauvihar", pratikraman: "Pratikraman" },
      tap: { heading: "Meri tapasya", today: "Aaj ka tap", day: "{date} ka tap", open: "Poora mahina aur purane din", noted: "Note kiya: {name}", removed: "Hataya: {name}", undo: "Wapas lein", empty: "kuch note nahi", pick: "Tap jodne ya badalne ke liye koi din chunein.", totals: "{month} mein kitne din", none: "Is mahine mein kuch note nahi hai.", stays: "Yeh aapke account mein save hota hai, taaki har device par rahe. Ise koi aur nahi dekh sakta. Bachchon ka Daily Tap isse alag hai.", children: "Bachche mata-pita ki anumati se hi upvas karein.", items: { ekasana: "Ekasan", ayambil: "Ayambil", upvas: "Upvas" } },
    },
    home: { heading: "Home par kya dikhe", hint: "Jo kaam ka na ho, use hata dein.", first: "Sabse pehle kaun sa page khule", pages: { home: "Home", quizzes: "Quizzes", library: "Library", guide: "Ask {Sadhu|Sadhvi} ji" }, cards: { shelf: "Library", gatha: "Aaj ki gatha", sadhana: "Sadhana", sun: "Pachkhan ka samay", jaap: "Navkar jaap", samayik: "Samayik", vows: "Paanch vrat" } },
    voice: { auto: "Apne aap ({Sadhu|Sadhvi} ji jaisi)", woman: "Mahila ki awaaz", man: "Purush ki awaaz", device: "Is phone ki awaaz: {name}", speed: "Padhne ki speed", speeds: { slow: "Dheere", normal: "Normal", fast: "Tez" }, tanpura: { label: "Gatha ke saath tanpura", hint: "Gatha sunte samay halka sur" } },
    install: { label: "App install karein", share: "Safari mein Share dabayein, phir “Add to Home Screen”", button: "Install karein" },
    bell: { settings: "Roz yaad dilane ki settings", close: "Band karein" },
  },
};
