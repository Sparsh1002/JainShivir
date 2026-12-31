import type { Locale } from "./messages";

const en = {
  overview: "Today at a glance", children: "Children", present: "Present today", documents: "Items to approve",
  team: "Team", none: "No staff yet. Add the first person below.", you: "You", remove: "Remove {role} from {name}", removeConfirm: "Remove the {role} role from {name}? They lose that access straight away.",
  add: "Add someone to the team", who: "They need an account with a verified email first.", archived: "Archived",
  changes: "Recent changes", grant: "{by} gave {person} the {role} role", revoke: "{by} removed the {role} role from {person}", someone: "Someone",
  levels: "Who can do what",
  levelList: [
    { name: "Super admin", text: "Looks after everything. Only they choose Central managers and read the activity log and feedback." },
    { name: "Central manager", text: "Runs the whole app: creates Shivirs, chooses Shivir managers and quiz and library admins, and can do everything in every Shivir." },
    { name: "Shivir manager", text: "Runs only their own Shivirs: children, attendance, Tap, programme, notices, and library items." },
    { name: "Quiz admin, library admin", text: "Each looks after only the quizzes or only the library." },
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
      { name: "मुख्य व्यवस्थापक", text: "सब कुछ सँभालते हैं। केंद्रीय प्रबंधक केवल वही चुनते हैं, और गतिविधि लॉग और सुझाव केवल वही पढ़ते हैं।" },
      { name: "केंद्रीय प्रबंधक", text: "पूरा ऐप सँभालते हैं: शिविर बनाते हैं, शिविर प्रबंधक और प्रश्नोत्तरी और पुस्तकालय व्यवस्थापक चुनते हैं, और हर शिविर में सब कुछ कर सकते हैं।" },
      { name: "शिविर प्रबंधक", text: "केवल अपने शिविर सँभालते हैं: बच्चे, उपस्थिति, तप, कार्यक्रम, सूचनाएँ और पुस्तकालय की सामग्री।" },
      { name: "प्रश्नोत्तरी व्यवस्थापक, पुस्तकालय व्यवस्थापक", text: "केवल प्रश्नोत्तरी या केवल पुस्तकालय सँभालते हैं।" },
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
      { name: "Super admin", text: "Sab kuch sambhalte hain. Central manager sirf wahi chunte hain, aur activity log aur feedback sirf wahi padhte hain." },
      { name: "Central manager", text: "Poora app sambhalte hain: Shivir banate hain, Shivir manager aur quiz aur library admin chunte hain, aur har Shivir mein sab kuch kar sakte hain." },
      { name: "Shivir manager", text: "Sirf apne Shivir sambhalte hain: bachche, attendance, Tap, programme, notices aur library items." },
      { name: "Quiz admin, library admin", text: "Sirf quiz ya sirf library sambhalte hain." },
      { name: "Member", text: "Baaki sabhi log. Seekhte hain, quiz khelte hain aur apne bachchon ki jaankari dekhte hain." },
    ],
    ownRoles: "Koi bhi apna role khud nahi badal sakta.",
  },
};
