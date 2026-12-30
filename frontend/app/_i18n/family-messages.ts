import type { Locale } from "./messages";

// The parent's page about each child. Sentences about a child fit a boy and a girl.
const en = {
  loading: "Loading...", failed: "Could not load this. Try again.",
  choose: "Choose a child", chips: { present: "Here today", absent: "Absent today", none: "Not marked today" },
  verify: { heading: "See your children", text: "Verify your mobile number. If the organizer saved this number for your child, your child appears here right away." },
  noPhone: { heading: "No child here yet", text: "Children appear by mobile number, but sign-in by phone is not switched on here. Please ask your organizer." },
  noMatch: { heading: "No child on this number yet", number: "Your verified number", text: "Ask the organizer of the Shivir to check the parent’s number saved for your child. Once it is this number, your child appears here by itself.", again: "Look again" },
  gone: { heading: "This child is no longer shown", text: "The saved number has changed. If that is a mistake, ask the organizer.", again: "Show my children" },
  today: {
    present: "Here today", absent: "Marked absent today", open: "Attendance is not marked yet", openHint: "It appears here when the organizer has saved it.",
    absentHint: "If you did not expect this, please speak to an organizer.",
    before: "Starts in {days} days", tomorrow: "Starts tomorrow", over: "This Shivir is over", overHint: "Everything saved stays here to look back on.",
    day: "Day {day} of {days}", tap: "Tap today: {name}",
  },
  next: { heading: "Today’s programme", now: "Now", next: "Next", done: "Today’s programme is over.", all: "Whole programme", until: "until {time}" },
  week: {
    heading: "Last 7 days",
    none: "Nothing was marked in the last 7 days.", all: "Here on all {count} marked days.", one: "Here on the one day that was marked.", some: "Here on {present} of {marked} marked days.", away: "Not here on the marked days.",
    better: "That is more than in the week before.", tap: "Tap on {count} days.", tapOne: "Tap on one day.",
    list: "Attendance in the last 7 days",
  },
  month: {
    heading: "Attendance and Tap", sum: "Here: {present} days. Absent: {absent}. Tap: {tap}.", none: "Nothing was marked in this month.",
    pick: "Tap a day to see more.", present: "Here", absent: "Absent", open: "Not marked", tap: "Tap", noTap: "No Tap noted", key: "What the marks mean",
  },
  far: {
    heading: "So far", present: "days here", row: "days in a row", tap: "days with Tap", empty: "The first marked day will appear here.",
    kinds: "Tap by kind", times: "{count} days",
    steps: { first: "First day at the Shivir", days: "{count} days at the Shivir", row: "{count} days in a row", tap: "First Tap. Anumodana!" },
  },
  ask: {
    heading: "Ask at home", about: "“{title}” was today. What did you like about it?",
    questions: ["What was the best moment today?", "Which new word or line did you learn today?", "Whom did you help today?", "What would you like to try at home?", "Which story did you hear, and what does it teach us?", "Which small niyam shall we keep together tomorrow?", "Who sat next to you today?"],
  },
  contact: { heading: "Questions about the Shivir", call: "Call {name}" },
  refuse: {
    open: "This is not my child", confirm: "Hide {name} from your account? The organizer gets a mark to check the number.",
    done: "Hidden. The organizer will check the number.",
  },
};

export type FamilyMessages = typeof en;

export const familyMessages: Record<Locale, FamilyMessages> = {
  en,
  hi: {
    loading: "खुल रहा है...", failed: "यह नहीं खुल पाया। फिर कोशिश करें।",
    choose: "बच्चा चुनें", chips: { present: "आज उपस्थित", absent: "आज अनुपस्थित", none: "आज दर्ज नहीं" },
    verify: { heading: "अपने बच्चों को देखें", text: "अपना मोबाइल नंबर सत्यापित करें। आयोजक ने बच्चे के साथ यही नंबर लिखा है, तो बच्चा यहाँ तुरंत दिखेगा।" },
    noPhone: { heading: "अभी यहाँ कोई बच्चा नहीं है", text: "बच्चे मोबाइल नंबर से दिखते हैं, पर यहाँ फ़ोन से लॉगिन चालू नहीं है। कृपया आयोजक से पूछें।" },
    noMatch: { heading: "इस नंबर पर अभी कोई बच्चा नहीं है", number: "आपका सत्यापित नंबर", text: "शिविर के आयोजक से कहें कि वे बच्चे के साथ लिखा अभिभावक का नंबर जाँचें। वहाँ यही नंबर होते ही बच्चा यहाँ अपने आप दिखेगा।", again: "फिर देखें" },
    gone: { heading: "यह बच्चा अब यहाँ नहीं दिखता", text: "दर्ज नंबर बदल गया है। अगर यह गलती है, तो आयोजक से कहें।", again: "मेरे बच्चे दिखाएँ" },
    today: {
      present: "आज उपस्थित", absent: "आज अनुपस्थित", open: "आज की उपस्थिति अभी दर्ज नहीं हुई", openHint: "आयोजक के सहेजते ही यहाँ दिखेगी।",
      absentHint: "अगर आपको इसका पता नहीं था, तो कृपया आयोजक से बात करें।",
      before: "{days} दिन बाद शुरू होगा", tomorrow: "कल से शुरू होगा", over: "यह शिविर पूरा हो गया", overHint: "सहेजा हुआ सब कुछ यहाँ देख सकते हैं।",
      day: "{days} में से दिन {day}", tap: "आज का तप: {name}",
    },
    next: { heading: "आज का कार्यक्रम", now: "अभी", next: "इसके बाद", done: "आज का कार्यक्रम पूरा हो गया।", all: "पूरा कार्यक्रम", until: "{time} तक" },
    week: {
      heading: "पिछले 7 दिन",
      none: "पिछले 7 दिनों में कुछ दर्ज नहीं हुआ।", all: "दर्ज हुए सभी {count} दिन उपस्थिति रही।", one: "जो एक दिन दर्ज हुआ, उसमें उपस्थिति रही।", some: "दर्ज हुए {marked} में से {present} दिन उपस्थिति रही।", away: "दर्ज हुए दिनों में उपस्थिति नहीं रही।",
      better: "यह उससे पिछले हफ़्ते से ज़्यादा है।", tap: "{count} दिन तप हुआ।", tapOne: "एक दिन तप हुआ।",
      list: "पिछले 7 दिनों की उपस्थिति",
    },
    month: {
      heading: "उपस्थिति और तप", sum: "उपस्थित: {present} दिन। अनुपस्थित: {absent}। तप: {tap}।", none: "इस महीने में कुछ दर्ज नहीं हुआ।",
      pick: "ज़्यादा देखने के लिए कोई दिन दबाएँ।", present: "उपस्थित", absent: "अनुपस्थित", open: "दर्ज नहीं", tap: "तप", noTap: "तप दर्ज नहीं", key: "निशानों का अर्थ",
    },
    far: {
      heading: "अब तक की यात्रा", present: "दिन उपस्थित", row: "दिन लगातार", tap: "दिन तप", empty: "पहला दिन दर्ज होते ही यहाँ दिखेगा।",
      kinds: "कौन सा तप कितने दिन", times: "{count} दिन",
      steps: { first: "शिविर का पहला दिन", days: "शिविर में {count} दिन", row: "लगातार {count} दिन", tap: "पहला तप। अनुमोदना!" },
    },
    ask: {
      heading: "घर पर पूछें", about: "आज “{title}” हुआ। उसमें क्या अच्छा लगा?",
      questions: ["आज सबसे अच्छा पल कौन सा था?", "आज कौन सा नया शब्द या पंक्ति सीखी?", "आज किसकी मदद की?", "कौन सी बात घर पर भी करना चाहोगे?", "कौन सी कहानी सुनी, और वह क्या सिखाती है?", "कल हम साथ में कौन सा छोटा नियम रखें?", "आज साथ में कौन बैठा था?"],
    },
    contact: { heading: "शिविर के बारे में पूछना हो", call: "{name} को फ़ोन करें" },
    refuse: {
      open: "यह मेरा बच्चा नहीं है", confirm: "{name} को अपने खाते से छिपाएँ? आयोजक को नंबर जाँचने का निशान दिखेगा।",
      done: "छिपा दिया गया। आयोजक नंबर जाँचेंगे।",
    },
  },
  hinglish: {
    loading: "Load ho raha hai...", failed: "Yeh load nahi hua. Dobara try karein.",
    choose: "Bachcha chunein", chips: { present: "Aaj present", absent: "Aaj absent", none: "Aaj mark nahi hua" },
    verify: { heading: "Apne bachchon ko dekhein", text: "Apna mobile number verify karein. Organizer ne bachche ke saath yahi number likha hai, to bachcha yahan turant dikhega." },
    noPhone: { heading: "Abhi yahan koi bachcha nahi hai", text: "Bachche mobile number se dikhte hain, par yahan phone se sign-in chalu nahi hai. Please organizer se poochein." },
    noMatch: { heading: "Is number par abhi koi bachcha nahi hai", number: "Aapka verified number", text: "Shivir ke organizer se kahein ki woh bachche ke saath likha parent ka number check karein. Wahan yahi number hote hi bachcha yahan apne aap dikhega.", again: "Phir dekhein" },
    gone: { heading: "Yeh bachcha ab yahan nahi dikhta", text: "Save kiya number badal gaya hai. Agar yeh galti hai, to organizer se kahein.", again: "Mere bachche dikhayein" },
    today: {
      present: "Aaj present", absent: "Aaj absent", open: "Aaj ki attendance abhi mark nahi hui", openHint: "Organizer ke save karte hi yahan dikhegi.",
      absentHint: "Agar aapko iska pata nahi tha, to please organizer se baat karein.",
      before: "{days} din baad shuru hoga", tomorrow: "Kal se shuru hoga", over: "Yeh Shivir poora ho gaya", overHint: "Save kiya hua sab kuch yahan dekh sakte hain.",
      day: "{days} mein se din {day}", tap: "Aaj ka Tap: {name}",
    },
    next: { heading: "Aaj ka programme", now: "Abhi", next: "Iske baad", done: "Aaj ka programme poora ho gaya.", all: "Poora programme", until: "{time} tak" },
    week: {
      heading: "Pichhle 7 din",
      none: "Pichhle 7 dinon mein kuch mark nahi hua.", all: "Mark hue sabhi {count} din present.", one: "Jo ek din mark hua, usmein present.", some: "Mark hue {marked} mein se {present} din present.", away: "Mark hue dinon mein present nahi.",
      better: "Yeh usse pichhle hafte se zyada hai.", tap: "{count} din Tap hua.", tapOne: "Ek din Tap hua.",
      list: "Pichhle 7 dinon ki attendance",
    },
    month: {
      heading: "Attendance aur Tap", sum: "Present: {present} din. Absent: {absent}. Tap: {tap}.", none: "Is mahine mein kuch mark nahi hua.",
      pick: "Zyada dekhne ke liye koi din dabayein.", present: "Present", absent: "Absent", open: "Mark nahi hua", tap: "Tap", noTap: "Tap note nahi hai", key: "Nishaanon ka matlab",
    },
    far: {
      heading: "Ab tak ki yatra", present: "din present", row: "din lagataar", tap: "din Tap", empty: "Pehla din mark hote hi yahan dikhega.",
      kinds: "Kaun sa Tap kitne din", times: "{count} din",
      steps: { first: "Shivir ka pehla din", days: "Shivir mein {count} din", row: "Lagataar {count} din", tap: "Pehla Tap. Anumodana!" },
    },
    ask: {
      heading: "Ghar par poochein", about: "Aaj “{title}” hua. Usmein kya achha laga?",
      questions: ["Aaj sabse achha pal kaun sa tha?", "Aaj kaun sa naya shabd ya line seekhi?", "Aaj kiski madad ki?", "Kaun si baat ghar par bhi karna chahoge?", "Kaun si kahani suni, aur woh kya sikhati hai?", "Kal hum saath mein kaun sa chhota niyam rakhein?", "Aaj saath mein kaun baitha tha?"],
    },
    contact: { heading: "Shivir ke baare mein poochna ho", call: "{name} ko phone karein" },
    refuse: {
      open: "Yeh mera bachcha nahi hai", confirm: "{name} ko apne account se chhupayein? Organizer ko number check karne ka mark dikhega.",
      done: "Chhupa diya gaya. Organizer number check karenge.",
    },
  },
};
