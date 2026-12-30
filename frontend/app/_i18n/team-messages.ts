import type { Locale } from "./messages";

const en = {
  overview: "Today at a glance", children: "Children", present: "Present today", documents: "Items to approve",
  team: "Team", none: "No staff yet. Add the first person below.", you: "You", remove: "Remove {role} from {name}", removeConfirm: "Remove the {role} role from {name}? They lose that access straight away.",
  add: "Add someone to the team", who: "They need an account with a verified email first.", archived: "Archived",
  changes: "Recent changes", grant: "{by} gave {person} the {role} role", revoke: "{by} removed the {role} role from {person}", someone: "Someone",
  levels: "Who can do what",
  levelList: [
    { name: "Super admin", text: "Looks after every Shivir and chooses the Shivir admins." },
    { name: "Shivir admin", text: "Runs one Shivir and chooses its organizers, quiz admins, and live quiz hosts." },
    { name: "Organizer, quiz admin, live quiz host", text: "Each does only their own job in that Shivir." },
    { name: "Member", text: "Everyone else. Learns, plays quizzes, and sees their own children." },
  ],
  ownRoles: "Nobody can change their own roles.",
};

type TeamMessages = typeof en;

export const teamMessages: Record<Locale, TeamMessages> = {
  en,
  hi: {
    overview: "आज एक नज़र में", children: "बच्चे", present: "आज उपस्थित", documents: "स्वीकृति बाकी",
    team: "टीम", none: "अभी कोई कार्यकर्ता नहीं है। नीचे पहले व्यक्ति को जोड़ें।", you: "आप", remove: "{name} से {role} की ज़िम्मेदारी हटाएँ", removeConfirm: "{name} से {role} की ज़िम्मेदारी हटाएँ? उनकी यह अनुमति तुरंत हट जाएगी।",
    add: "टीम में किसी को जोड़ें", who: "पहले उनका सत्यापित ईमेल वाला खाता होना चाहिए।", archived: "संग्रह में",
    changes: "हाल के बदलाव", grant: "{by} ने {person} को {role} की ज़िम्मेदारी दी", revoke: "{by} ने {person} से {role} की ज़िम्मेदारी हटाई", someone: "किसी",
    levels: "कौन क्या कर सकता है",
    levelList: [
      { name: "मुख्य व्यवस्थापक", text: "सभी शिविर सँभालते हैं और शिविर व्यवस्थापक चुनते हैं।" },
      { name: "शिविर व्यवस्थापक", text: "एक शिविर सँभालते हैं और उसके आयोजक, प्रश्नोत्तरी व्यवस्थापक और लाइव प्रश्नोत्तरी संचालक चुनते हैं।" },
      { name: "आयोजक, प्रश्नोत्तरी व्यवस्थापक, लाइव प्रश्नोत्तरी संचालक", text: "उस शिविर में सिर्फ़ अपना काम करते हैं।" },
      { name: "सदस्य", text: "बाकी सभी लोग। सीखते हैं, प्रश्नोत्तरी खेलते हैं और अपने बच्चों की जानकारी देखते हैं।" },
    ],
    ownRoles: "कोई भी अपनी ज़िम्मेदारी खुद नहीं बदल सकता।",
  },
  hinglish: {
    overview: "Aaj ek nazar mein", children: "Bachche", present: "Aaj present", documents: "Approve karne wale",
    team: "Team", none: "Abhi koi staff nahi hai. Neeche pehle vyakti ko jodein.", you: "Aap", remove: "{name} se {role} role hatayein", removeConfirm: "{name} se {role} role hatayein? Unka yeh access turant hat jayega.",
    add: "Team mein kisi ko jodein", who: "Pehle unka verified email wala account hona chahiye.", archived: "Archived",
    changes: "Recent changes", grant: "{by} ne {person} ko {role} role diya", revoke: "{by} ne {person} se {role} role hataya", someone: "Kisi",
    levels: "Kaun kya kar sakta hai",
    levelList: [
      { name: "Super admin", text: "Sabhi Shivir sambhalte hain aur Shivir admin chunte hain." },
      { name: "Shivir admin", text: "Ek Shivir sambhalte hain aur uske organizer, quiz admin aur live quiz host chunte hain." },
      { name: "Organizer, quiz admin, live quiz host", text: "Us Shivir mein sirf apna kaam karte hain." },
      { name: "Member", text: "Baaki sabhi log. Seekhte hain, quiz khelte hain aur apne bachchon ki jaankari dekhte hain." },
    ],
    ownRoles: "Koi bhi apna role khud nahi badal sakta.",
  },
};
