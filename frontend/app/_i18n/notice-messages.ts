import type { Locale } from "./messages";

const en = {
  kinds: { info: "Notice", event: "Event", urgent: "Important" }, everyone: "Everyone",
  eventAt: "Happens {time}", shows: "Will appear {time}", newBook: "New in the library", remove: "Delete", removeConfirm: "Delete this notice for everyone?",
  post: "Post a notice", postIntro: "Everyone you choose sees it here. People with notifications on also get it on their phone.",
  kind: "What is it?", hints: { info: "News, a change of plan, or anything people should know.", event: "Something at a set time. People get a reminder an hour before.", urgent: "Shown first and marked important." },
  title: "Title", titleHint: "For example: Pravachan at 8 in the main hall", body: "Message (optional)", audience: "Who should see it", allUsers: "Everyone who uses the app",
  when: "Date and time of the event", later: "Show it later", publishAt: "Show from", send: "Post", sent: "Posted.", scheduled: "Saved. It will appear at the time you chose.",
  invalid: "Check the title and times. The event must be later than now and later than the time the notice appears.",
  daily: {
    heading: "My daily reminders", at: "Time for {name}",
    names: { navkar: "Navkar jaap", samayik: "Samayik", swadhyay: "Swadhyay", chauvihar: "Chauvihar", pratikraman: "Pratikraman" },
    hints: { navkar: "Begin the day with one mala", samayik: "48 quiet minutes", swadhyay: "Read or listen to a little dharma", chauvihar: "Finish food and water before sunset", pratikraman: "Look back on the day" },
    needsPush: "Turn on notifications for this device above, or these reminders cannot reach you.",
    unsupported: "Daily reminders arrive as phone notifications, and this browser or server cannot send them yet. Your choices are still saved.",
  },
};

export type NoticeMessages = typeof en;

export const noticeMessages: Record<Locale, NoticeMessages> = {
  en,
  hi: {
    kinds: { info: "सूचना", event: "कार्यक्रम", urgent: "ज़रूरी" }, everyone: "सभी",
    eventAt: "समय: {time}", shows: "{time} पर दिखेगी", newBook: "पुस्तकालय में नया", remove: "मिटाएँ", removeConfirm: "यह सूचना सबके लिए मिटाएँ?",
    post: "सूचना भेजें", postIntro: "आप जिन्हें चुनेंगे, उन्हें यह यहाँ दिखेगी। जिनके नोटिफ़िकेशन चालू हैं, उन्हें फ़ोन पर भी मिलेगी।",
    kind: "यह क्या है?", hints: { info: "समाचार, कार्यक्रम में बदलाव या कोई भी ज़रूरी जानकारी।", event: "तय समय का कार्यक्रम। एक घंटा पहले याद दिलाया जाएगा।", urgent: "सबसे ऊपर और ज़रूरी निशान के साथ दिखेगी।" },
    title: "शीर्षक", titleHint: "जैसे: रात 8 बजे मुख्य हॉल में प्रवचन", body: "संदेश (वैकल्पिक)", audience: "किसे दिखे", allUsers: "ऐप के सभी लोग",
    when: "कार्यक्रम की तारीख और समय", later: "बाद में दिखाएँ", publishAt: "कब से दिखे", send: "भेजें", sent: "सूचना भेज दी गई।", scheduled: "सूचना सहेज ली गई। चुने हुए समय पर दिखेगी।",
    invalid: "शीर्षक और समय जाँचें। कार्यक्रम का समय अभी से और सूचना दिखने के समय से बाद का होना चाहिए।",
    daily: {
      heading: "मेरे रोज़ के रिमाइंडर", at: "{name} का समय",
      names: { navkar: "नवकार जाप", samayik: "सामायिक", swadhyay: "स्वाध्याय", chauvihar: "चौविहार", pratikraman: "प्रतिक्रमण" },
      hints: { navkar: "दिन की शुरुआत एक माला से", samayik: "48 मिनट शांति के", swadhyay: "थोड़ा धर्म पढ़ें या सुनें", chauvihar: "सूर्यास्त से पहले भोजन और पानी पूरा करें", pratikraman: "दिन भर का आत्म-चिंतन" },
      needsPush: "ऊपर इस डिवाइस के नोटिफ़िकेशन चालू करें, नहीं तो ये रिमाइंडर आप तक नहीं पहुँचेंगे।",
      unsupported: "रोज़ के रिमाइंडर फ़ोन के नोटिफ़िकेशन से आते हैं, और यह ब्राउज़र या सर्वर अभी उन्हें नहीं भेज सकता। आपकी पसंद फिर भी सहेजी रहेगी।",
    },
  },
  hinglish: {
    kinds: { info: "Notice", event: "Event", urgent: "Zaroori" }, everyone: "Sabhi",
    eventAt: "Samay: {time}", shows: "{time} par dikhega", newBook: "Library mein naya", remove: "Delete karein", removeConfirm: "Yeh notice sabke liye delete karein?",
    post: "Notice post karein", postIntro: "Aap jinhe chunenge, unhe yeh yahan dikhega. Jinke notifications on hain, unhe phone par bhi milega.",
    kind: "Yeh kya hai?", hints: { info: "News, plan mein badlaav, ya koi bhi zaroori jaankari.", event: "Tay samay ka event. Ek ghanta pehle reminder milega.", urgent: "Sabse upar aur zaroori mark ke saath dikhega." },
    title: "Title", titleHint: "Jaise: Raat 8 baje main hall mein pravachan", body: "Message (optional)", audience: "Kise dikhe", allUsers: "App ke sabhi log",
    when: "Event ki date aur time", later: "Baad mein dikhayein", publishAt: "Kab se dikhe", send: "Post karein", sent: "Post ho gaya.", scheduled: "Save ho gaya. Chune hue time par dikhega.",
    invalid: "Title aur time check karein. Event ka time abhi se aur notice dikhne ke time se baad ka hona chahiye.",
    daily: {
      heading: "Mere roz ke reminders", at: "{name} ka time",
      names: { navkar: "Navkar jaap", samayik: "Samayik", swadhyay: "Swadhyay", chauvihar: "Chauvihar", pratikraman: "Pratikraman" },
      hints: { navkar: "Din ki shuruaat ek mala se", samayik: "48 minute shaanti ke", swadhyay: "Thoda dharm padhein ya sunein", chauvihar: "Suryast se pehle khaana aur paani poora karein", pratikraman: "Din bhar ka aatm-chintan" },
      needsPush: "Upar is device ke notifications on karein, nahi to yeh reminders aap tak nahi pahunchenge.",
      unsupported: "Roz ke reminders phone notifications se aate hain, aur yeh browser ya server abhi unhe nahi bhej sakta. Aapki pasand phir bhi saved rahegi.",
    },
  },
};
