import type { Locale } from "./messages";

const en = {
  open: "Groups, Tap, and absence notice", openHint: "Optional extras, and a contact for parents", save: "Save", cancel: "Cancel", saved: "Saved.",
  groups: {
    heading: "Child groups", hint: "For example Bal and Kishor. Organizers then put each child in a group under Children.", none: "No groups yet. Without groups, nothing changes for anyone.",
    name: "Group name", nameHint: "For example: Bal", add: "Add group", edit: "Change group", children: "Children: {count}",
    remove: "Remove group", removeConfirm: "Remove the group “{name}”? The children and their records stay.",
    filter: "Show a group", all: "All", without: "No group", empty: "There are no children in this group.",
    choose: "Put children in groups", chooseHint: "Tick the children, choose a group, and save.", everyone: "Tick everyone on this page", group: "Group", takeOut: "Take out of the group", put: "Save group", chosen: "Chosen: {count}",
  },
  tap: {
    heading: "Daily Tap entries", hint: "Turn off what this Shivir doesn’t use. Saved records stay as they are.", add: "Add Tap entry", edit: "Change Tap entry",
    nameEn: "Name in English", nameEnHint: "For example: Navkarsi", nameHi: "Name in Hindi", nameHiHint: "For example: नवकारसी", position: "Place among your own entries, 1 to 99 (optional)",
    show: "Show {name}", fixed: "This entry has records, so its name can’t be changed and it can’t be deleted. Turn it off and add a new one instead.",
    remove: "Delete", removeConfirm: "Delete the Tap entry “{name}”?",
  },
  absence: {
    heading: "Absence notice", label: "Tell parents about an absence",
    hint: "Parents linked to a child see a notice in the bell 5 minutes after the child is saved as absent. If you correct the mark, the notice changes too.",
    kind: "Attendance", today: "{name} was marked absent today", other: "{name} was marked absent on {date}", ask: "If you did not expect this, please speak to an organizer.",
    presentToday: "{name} is marked present today", presentOther: "{name} is marked present on {date}", corrected: "The earlier absence was corrected.",
  },
  contact: { heading: "Contact for parents", hint: "Linked parents see this name and number with a call button. Enter only someone who has agreed.", none: "No contact yet. Parents see nothing here.", name: "Name", number: "Mobile number", numberHint: "Parents of this Shivir can call this number.", add: "Add contact", edit: "Change contact", remove: "Remove contact", removeConfirm: "Remove the contact? Parents then no longer see it." },
  problems: {
    invalid_phone: "Enter a valid phone number.", invalid_name: "Enter a name of up to 40 characters.", exists: "This name is already used.", too_many: "You can add up to 20.",
    in_use: "This entry already has records. Turn it off instead.", not_found: "This or your access has changed. Close this and look again.",
  },
};

export type SetupMessages = typeof en;

export const setupMessages: Record<Locale, SetupMessages> = {
  en,
  hi: {
    open: "समूह, तप और अनुपस्थिति की सूचना", openHint: "वैकल्पिक सुविधाएँ और अभिभावकों के लिए संपर्क", save: "सहेजें", cancel: "रद्द करें", saved: "सहेज लिया गया।",
    groups: {
      heading: "बच्चों के समूह", hint: "जैसे बाल और किशोर। फिर आयोजक “बच्चे” में हर बच्चे को समूह में रखते हैं।", none: "अभी कोई समूह नहीं है। समूह के बिना किसी के लिए कुछ नहीं बदलता।",
      name: "समूह का नाम", nameHint: "जैसे: बाल", add: "समूह जोड़ें", edit: "समूह बदलें", children: "बच्चे: {count}",
      remove: "समूह हटाएँ", removeConfirm: "समूह “{name}” हटाएँ? बच्चे और उनके रिकॉर्ड बने रहेंगे।",
      filter: "समूह चुनें", all: "सभी", without: "बिना समूह", empty: "इस समूह में कोई बच्चा नहीं है।",
      choose: "बच्चों को समूह में रखें", chooseHint: "बच्चों पर निशान लगाएँ, समूह चुनें और सहेजें।", everyone: "इस पेज के सभी बच्चे चुनें", group: "समूह", takeOut: "समूह से निकालें", put: "समूह सहेजें", chosen: "चुने गए: {count}",
    },
    tap: {
      heading: "दैनिक तप के विकल्प", hint: "जो इस शिविर में काम नहीं आता, उसे बंद करें। सहेजे गए रिकॉर्ड वैसे ही रहते हैं।", add: "तप जोड़ें", edit: "तप बदलें",
      nameEn: "अंग्रेज़ी में नाम", nameEnHint: "जैसे: Navkarsi", nameHi: "हिंदी में नाम", nameHiHint: "जैसे: नवकारसी", position: "आपके जोड़े तपों में स्थान, 1 से 99 (वैकल्पिक)",
      show: "{name} दिखाएँ", fixed: "इस तप के रिकॉर्ड हैं, इसलिए इसका नाम बदला या मिटाया नहीं जा सकता। इसे बंद करके नया जोड़ें।",
      remove: "मिटाएँ", removeConfirm: "तप “{name}” मिटाएँ?",
    },
    absence: {
      heading: "अनुपस्थिति की सूचना", label: "माता-पिता को अनुपस्थिति बताएँ",
      hint: "अनुपस्थित सहेजने के 5 मिनट बाद बच्चे से जुड़े माता-पिता को घंटी में सूचना दिखती है। उपस्थिति सुधारने पर सूचना भी बदल जाती है।",
      kind: "उपस्थिति", today: "{name}: आज अनुपस्थिति दर्ज हुई", other: "{name}: {date} को अनुपस्थिति दर्ज हुई", ask: "अगर आपको इसका पता नहीं था, तो कृपया आयोजक से बात करें।",
      presentToday: "{name}: आज उपस्थिति दर्ज है", presentOther: "{name}: {date} को उपस्थिति दर्ज है", corrected: "पहले दर्ज अनुपस्थिति सुधार दी गई है।",
    },
    contact: { heading: "अभिभावकों के लिए संपर्क", hint: "जुड़े अभिभावकों को यह नाम, नंबर और फ़ोन करने का बटन दिखता है। केवल उन्हीं का नंबर लिखें जो सहमत हों।", none: "अभी कोई संपर्क नहीं है। अभिभावकों को यहाँ कुछ नहीं दिखता।", name: "नाम", number: "मोबाइल नंबर", numberHint: "इस शिविर के अभिभावक इस नंबर पर फ़ोन कर सकते हैं।", add: "संपर्क जोड़ें", edit: "संपर्क बदलें", remove: "संपर्क हटाएँ", removeConfirm: "संपर्क हटाएँ? फिर अभिभावकों को यह नहीं दिखेगा।" },
    problems: {
      invalid_phone: "सही फ़ोन नंबर लिखें।", invalid_name: "40 अक्षरों तक का नाम लिखें।", exists: "यह नाम पहले से है।", too_many: "20 तक जोड़ सकते हैं।",
      in_use: "इसके रिकॉर्ड पहले से हैं। इसे बंद कर दें।", not_found: "यह या आपकी अनुमति बदल गई है। इसे बंद करके फिर देखें।",
    },
  },
  hinglish: {
    open: "Groups, Tap aur absence notice", openHint: "Optional features aur parents ke liye contact", save: "Save karein", cancel: "Cancel karein", saved: "Save ho gaya.",
    groups: {
      heading: "Bachchon ke groups", hint: "Jaise Bal aur Kishor. Phir organizers “Bachche” mein har bachche ko group mein rakhte hain.", none: "Abhi koi group nahi hai. Group ke bina kisi ke liye kuch nahi badalta.",
      name: "Group ka naam", nameHint: "Jaise: Bal", add: "Group jodein", edit: "Group badlein", children: "Bachche: {count}",
      remove: "Group hatayein", removeConfirm: "Group “{name}” hatayein? Bachche aur unke records rahenge.",
      filter: "Group chunein", all: "Sabhi", without: "Bina group", empty: "Is group mein koi bachcha nahi hai.",
      choose: "Bachchon ko group mein rakhein", chooseHint: "Bachchon par tick lagayein, group chunein aur save karein.", everyone: "Is page ke sabhi bachche chunein", group: "Group", takeOut: "Group se nikaalein", put: "Group save karein", chosen: "Chune gaye: {count}",
    },
    tap: {
      heading: "Daily Tap ke options", hint: "Jo is Shivir mein kaam nahi aata, use band karein. Save kiye hue records waise hi rehte hain.", add: "Tap jodein", edit: "Tap badlein",
      nameEn: "English mein naam", nameEnHint: "Jaise: Navkarsi", nameHi: "Hindi mein naam", nameHiHint: "Jaise: नवकारसी", position: "Aapke jode Tap mein jagah, 1 se 99 (optional)",
      show: "{name} dikhayein", fixed: "Is Tap ke records hain, isliye iska naam badla ya delete nahi ho sakta. Ise band karke naya jodein.",
      remove: "Delete karein", removeConfirm: "Tap “{name}” delete karein?",
    },
    absence: {
      heading: "Absence notice", label: "Parents ko absence batayein",
      hint: "Absent save hone ke 5 minute baad bachche se jude parents ko bell mein notice dikhta hai. Attendance theek karne par notice bhi badal jaata hai.",
      kind: "Attendance", today: "{name}: aaj absent mark hua", other: "{name}: {date} ko absent mark hua", ask: "Agar aapko iska pata nahi tha, to please organizer se baat karein.",
      presentToday: "{name}: aaj present mark hai", presentOther: "{name}: {date} ko present mark hai", corrected: "Pehle wala absent mark theek kar diya gaya hai.",
    },
    contact: { heading: "Parents ke liye contact", hint: "Linked parents ko yeh naam, number aur call ka button dikhta hai. Sirf unka number likhein jo sehmat hon.", none: "Abhi koi contact nahi hai. Parents ko yahan kuch nahi dikhta.", name: "Naam", number: "Mobile number", numberHint: "Is Shivir ke parents is number par call kar sakte hain.", add: "Contact jodein", edit: "Contact badlein", remove: "Contact hatayein", removeConfirm: "Contact hatayein? Phir parents ko yeh nahi dikhega." },
    problems: {
      invalid_phone: "Sahi phone number likhein.", invalid_name: "40 characters tak ka naam likhein.", exists: "Yeh naam pehle se hai.", too_many: "20 tak jod sakte hain.",
      in_use: "Iske records pehle se hain. Ise band kar dein.", not_found: "Yeh ya aapka access badal gaya hai. Ise band karke phir dekhein.",
    },
  },
};
