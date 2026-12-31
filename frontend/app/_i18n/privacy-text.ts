import type { Locale } from "./messages";

// OPERATOR DETAILS: fill these in before launch. They appear on the privacy, terms, delete-account, and help pages in all three languages.
// While name or email is empty, those pages say that the Shivir's organizers will add the details.
export const operator = { name: "", address: "", email: "", grievanceName: "", grievanceEmail: "" };

// Change both when the meaning of the privacy policy, the terms, or the deletion page changes.
// A lawyer and the Sangh should approve these texts before launch.
export const policyVersion = "1.3";
export const policyDate = "2026-12-28";

// A paragraph, a list, or a table of two columns.
export type PolicyBlock = string | string[] | { columns: [string, string]; rows: [string, string][] };
export type PolicySection = { id: string; heading: string; body: PolicyBlock[] };
export type Policy = { title: string; intro: string; short: string[]; sections: PolicySection[] };

export type PolicyCopy = {
  version: string; contents: string; inShort: string; home: string; more: string; languages: string; review: string;
  operator: { pending: string; name: string; address: string; email: string; grievance: string };
};

export const policyCopy: Record<Locale, PolicyCopy> = {
  en: {
    version: "Version {version}, {date}", contents: "On this page", inShort: "In short", home: "Back to the app", more: "Also read", languages: "Read in another language",
    review: "For staff: a lawyer and the Sangh should approve this text before launch.",
    operator: { pending: "The Shivir’s organizers will add the name, address, and contact details here before launch.", name: "Run by", address: "Address", email: "Email", grievance: "For complaints" },
  },
  hi: {
    version: "संस्करण {version}, {date}", contents: "इस पेज पर", inShort: "थोड़े में", home: "ऐप पर वापस जाएँ", more: "यह भी पढ़ें", languages: "दूसरी भाषा में पढ़ें",
    review: "कार्यकर्ताओं के लिए: ऐप शुरू करने से पहले वकील और संघ इस लेख को स्वीकृति दें।",
    operator: { pending: "शिविर के आयोजक ऐप शुरू होने से पहले यहाँ नाम, पता और संपर्क जोड़ेंगे।", name: "संचालक", address: "पता", email: "ईमेल", grievance: "शिकायत के लिए" },
  },
  hinglish: {
    version: "Version {version}, {date}", contents: "Is page par", inShort: "Thode mein", home: "App par wapas jaayein", more: "Yeh bhi padhein", languages: "Doosri bhasha mein padhein",
    review: "Staff ke liye: app launch karne se pehle lawyer aur Sangh is text ko approve karein.",
    operator: { pending: "Shivir ke organizers launch se pehle yahan naam, pata aur contact jodenge.", name: "Sanchalak", address: "Pata", email: "Email", grievance: "Shikayat ke liye" },
  },
};

export const privacyText: Record<Locale, Policy> = {
  en: {
    title: "Privacy policy", intro: "This page explains what Jinalya knows about you and your family, why, and what you can do about it.",
    short: ["We ask only for what the app needs. There are no ads, and we do not sell your details.", "Accounts are for adults. A child’s record is seen only by the organizers of that Shivir and the parent with the saved, verified number.", "In quizzes others see your avatar, short name, and score. The quiz team also sees your full name, times, and answers.", "Your AI chat is not saved on our server. Speech recognition and read-aloud usually run on your device after one download.", "You can download your details and delete your account yourself, in your Profile."],
    sections: [
      { id: "who", heading: "Who runs the app", body: ["Jinalya helps Jain Shivirs with registration, attendance, learning, and daily sadhana. The organization named here decides how your details are used and is responsible for them."] },
      {
        id: "collect", heading: "What we collect, and why", body: [
          { columns: ["What", "Why"], rows: [
            ["Your name and verified email or mobile number", "To make your account, sign you in, and help you."],
            ["Date of birth", "To check that you are 18 or older."],
            ["Indian state and city", "For your profile, and to work out pachkhan times if you do not share your location."],
            ["Photo, about line, and extra contact, if you add them", "For your profile. An extra contact is never used to sign in."],
            ["Your avatar and your short name, such as ‘Asha S.’", "So others can recognize you in quizzes and rankings without seeing your photo."],
            ["A child’s name and group, the parent’s number, attendance, and daily Tap. The birth date only when two children have the same name and number", "So organizers can run the Shivir and parents can follow it. If the Shivir turns it on, linked parents also get a notice of an absence."],
            ["Quiz registrations, answers, times, scores, and when you joined or lost the connection in a live quiz", "To run quizzes fairly and show results."],
            ["Feedback you send: the topic, your text, the time, the app’s version, the page, phone or web, language, and light or dark. After an error, also its number", "To repair faults and improve the app. No chat, location, or picture is sent along."],
            ["Days you practised, and how many AI replies you used", "To show your streak and share AI replies fairly."],
            ["Your sadhana ticks, tapasya notes, Navkar jaap counts, and the settings you choose (language, theme, comfort)", "So your practice and preferences follow you when you sign in on another device. Only you can see them."],
            ["What Sadhu ji and Sadhvi ji (AI) remember: which topics you talked about, how deeply to explain, and the name you want to be called", "To continue where you stopped. You can see it, turn it off, or erase it at any time."],
            ["Your daily reminder times and your browser’s notification address", "To send the notifications you turned on."],
            ["Important actions, such as signing in, changing a verified contact, saving attendance, opening a library item, or asking the AI", "To keep records safe and find mistakes. The log has the action, name, and time, never what you typed."],
            ["Which parts of the app are used, such as a page, a quiz, a book being opened, finishing sadhana, or completing a mala, and the kind of browser", "To see what helps people and what to improve. We never note which book it was, or what was searched for or asked. We note your account only if your date of birth says you are 18 or older and you are not a parent in a Shivir. For everyone else we only count, without saying who it was."],
            ["Faults, slow answers, and refused requests: what happened, on which page, the app’s version, and the kind of browser", "To find and repair faults and to notice attacks. If you were signed in, your account can be noted. What you typed is not."],
            ["A shortened form of your internet address, after a wrong code or a refused request", "To notice attacks. Many phones share the same shortened form."],
            ["A scrambled form of your internet address", "To stop people from requesting too many codes."],
          ] },
          "We ask you for these details, except a child’s record and the parent’s number, which an organizer adds.",
        ],
      },
      { id: "never", heading: "What we do not do", body: [["We do not show ads or sell details.", "We do not follow you on other sites.", "We do not receive your location. It stays on your phone.", "We do not save your voice or your AI chat on our server.", "We do not read your contacts or messages."]] },
      {
        id: "seen", heading: "Who can see what", body: [
          { columns: ["Who", "What they see"], rows: [
            ["Only you, in the app", "Your photo, about line, date of birth, place, daily reminders, sadhana, tapasya, jaap counts, and settings."],
            ["Other players", "Your avatar, your short name, and your score or place. You can hide your name in the ranking of all quizzes."],
            ["The quiz team (the maker and colleagues with the same role) and super admins", "Your full name, times, answers, and score, also in files they download. These files have no phone numbers or birth dates."],
            ["Shivir managers", "The children of the Shivirs they manage, the parent’s number, and those children’s records, with totals and team names. They can download attendance and Tap with the children’s names."],
            ["The parent with the saved, verified number", "The records of their own child, and the name and number of a contact person if the Shivir enters one."],
            ["Central managers", "The same as Shivir managers for every Shivir, with quiz results and the list of all accounts with partly hidden email and phone."],
            ["Super admins", "Everything Central managers see, totals of how the app is used, the activity log with names including children’s, and feedback with the sender’s name."],
          ] },
          "The few people who look after our server can reach stored data when they must repair something or follow the law.",
        ],
      },
      {
        id: "quizzes", heading: "Quizzes", body: [
          "The server keeps the time and the score. A live quiz starts by itself at the set time, and is called off if nobody comes within 30 minutes.",
          "In some live quizzes a wrong answer or a low score puts a player out. The app does this by the rules shown before the start. If your connection breaks, one missed question is forgiven, so we note when it broke and came back.",
          "The quiz team can download the results. We cannot delete a file that was already downloaded, so the team should delete it when it is no longer needed.",
        ],
      },
      {
        id: "ai", heading: "AI and voice", body: [
          "Sadhu ji and Sadhvi ji in this app are an AI helper, not a real Sadhu or Sadhvi. We send your question and up to 4 recent questions and answers to an AI service, without your name or account. If remembering is on, we also send the topics you talked about before and how deeply to explain. Please do not type private details in the chat.",
          "The chat is not saved on our server. It stays in your browser until you close the tab, sign out, or delete it. Between visits we remember only the topics, how deeply to explain, and the name for your greeting. That name is never sent to the AI service. In the chat’s three dots you can see this, erase it, or turn it off.",
          "When you have an answer read aloud, speech usually runs on your device after a one-time download of the voice model. Your text stays on the phone for that step. If on-device voice is not ready, your phone’s own reader is used. A server voice is only a fallback when those are unavailable.",
          "If you speak a question, recognition usually runs on your device after a one-time download of the speech model. Audio is not sent away for that inference. Until the model is ready, or if it fails, the browser may write the text (it may use the browser company’s online service), and we receive only the text. When those are unavailable, a short recording may be sent to our listen service so we can return only the text; the recording is not kept.",
          "Quiz staff can also use AI to suggest or translate questions. AI can be wrong. It does not replace a Sadhu, Sadhvi, teacher, or doctor.",
        ],
      },
      {
        id: "helpers", heading: "Services that help us", body: [
          "We use other services for some work. Each gets only what it needs.",
          { columns: ["Service", "What it gets"], rows: [
            ["Hosting and backups", "The data the app stores."],
            ["Email service", "Your email address and the sign-in code."],
            ["SMS service, if phone sign-in is on", "Your mobile number and the sign-in code."],
            ["AI service", "The question, the recent chat, and what is remembered about topics and depth, without your name."],
            ["On-device voice models (first use)", "Downloaded to your device; speech recognition and read-aloud run locally after that."],
            ["Listen service (fallback)", "A short recording of your spoken question, only when on-device and browser recognition are unavailable. We keep the text, not the recording."],
            ["Notification service of Google, Apple, Mozilla, or Microsoft", "The notification, sent to your browser."],
            ["YouTube, when you play a YouTube video", "What YouTube collects under its own privacy policy. We use its reduced-cookie player."],
          ] },
          "We may also give details to the authorities when the law requires it.",
        ],
      },
      {
        id: "children", heading: "Children", body: [
          "Accounts are only for adults. A child’s record is made by an organizer. It has the child’s name, a parent’s mobile number, attendance, and Tap. It has no photo of the child, and we do not show children ads or follow their behaviour. A child may be using a parent’s phone, so a parent’s use of the app is only counted, never noted with the account.",
          "Organizers must get the parent’s agreement before they add a child. The app does not check this by itself yet.",
          "Whoever signs in with the saved and verified mobile number sees the child. If the number is wrong, that person can say that it is not their child. The child is then hidden from them, and the organizer checks the number.",
          "A parent can ask the Shivir’s organizer, or the contact on this page, to show, correct, or delete a child’s record, or to stop using it.",
        ],
      },
      {
        id: "device", heading: "What stays on your phone", body: [
          "A copy of your theme, language, settings, sadhana, tapasya, and jaap count also stays in your browser so the app works offline. When you are signed in, the same records are kept with your account and restored on your other devices. The Samayik timer, saved books, reading place, and rounded location stay only in this browser. Clearing the browser’s data removes the local copies. Anyone who uses the same phone and browser may see them.",
          "Books you download are saved in this browser for your account only. They are removed when you sign out, delete your account, or may no longer open them, and when someone else signs in. Without internet they open for up to 7 days after the app last confirmed your login. Your name is kept with them so the app can greet you.",
          "Feedback you have not sent yet stays on this phone until you send it, clear it, or delete your account here. Signing out does not remove it.",
          "We use only the cookies needed to sign you in. There are no tracking cookies. Counts and faults that could not be sent yet wait in this browser for up to 7 days.",
        ],
      },
      {
        id: "kept", heading: "How long we keep things", body: [
          { columns: ["What", "How long"], rows: [
            ["Sign-in code", "Works for 5 minutes. We keep only a scrambled form."],
            ["Record that a code was sent to your email or number", "Until you delete your account. If you never finished making one, ask us to remove it."],
            ["Login", "24 hours, or until you sign out."],
            ["Profile, photo, quiz answers, sadhana, tapasya, jaap counts, and settings", "Until you change them or delete your account."],
            ["Feedback you sent", "Up to a year, or until you delete your account."],
            ["What Sadhu ji and Sadhvi ji (AI) remember", "Until you erase it, turn it off, or delete your account."],
            ["Child’s attendance and Tap", "As long as the Shivir needs them. A parent can ask for deletion."],
            ["Parent’s number", "Until an organizer changes or removes it."],
            ["Activity log", "365 days."],
            ["Which parts of the app are used", "90 days if noted with an account. Daily counts, without any account, for 2 years."],
            ["Faults, slow answers, refused requests, and shortened internet addresses", "30 days."],
            ["Notices", "Shown for 30 days."],
            ["Notification address", "Until you turn notifications off or sign out, or the address stops working."],
            ["Backup copies", "Deleted data can stay in a backup until that backup is replaced."],
          ] },
        ],
      },
      { id: "security", heading: "How we protect it", body: [["There is no password to steal. Sign-in codes are short-lived and stored only in scrambled form.", "Each person sees only what their role allows, and the server checks this every time.", "Changes to attendance and roles are recorded.", "You can sign out your other devices from your Profile."], "No system is perfectly safe. Never share your sign-in code, and sign out on a shared phone."] },
      {
        id: "rights", heading: "Your rights", body: [
          ["See and correct your details in your Profile. For a child’s record, ask an organizer.", "Download your profile and your feedback messages with ‘Download my details’. Ask us for anything the file does not have.", "Delete your account in your Profile or on the ‘Delete account’ page.", "Take back your consent at any time: turn off a permission, remove your photo, or delete your account. What was done before that stays lawful.", "Name someone who can use these rights for you if you die or cannot do it yourself.", "Complain. Write to us first, and we will answer as soon as we can."],
          "If our answer does not help, you can complain to the Data Protection Board of India once it accepts complaints.",
        ],
      },
      { id: "breach", heading: "If something goes wrong", body: ["If your details are leaked or lost, we will tell you in the app or through your verified contact. We will say what happened, what it can mean for you, and what you can do. We will also tell the authorities when the law requires it."] },
      { id: "abroad", heading: "Outside India", body: ["Some of the services above may use computers outside India. We send them only what this page lists, and we follow any limits the Indian government sets."] },
      { id: "changes", heading: "Changes to this page", body: ["When we change this policy, we change its version and date. We will tell you about important changes with a notice behind the bell in the app, and ask again where your consent is needed."] },
      { id: "contact", heading: "Contact", body: ["For questions, requests, or complaints about your details, use this contact."] },
    ],
  },
  hi: {
    title: "गोपनीयता नीति", intro: "जिनालय आपके और आपके परिवार के बारे में क्या जानता है, क्यों, और आप क्या कर सकते हैं, यह इस पेज पर लिखा है।",
    short: ["हम वही जानकारी लेते हैं जिसकी ऐप को ज़रूरत है। कोई विज्ञापन नहीं, और हम आपकी जानकारी नहीं बेचते।", "खाते बड़ों के लिए हैं। बच्चे का रिकॉर्ड केवल उस शिविर के आयोजक और दर्ज, सत्यापित नंबर वाले अभिभावक देखते हैं।", "प्रश्नोत्तरी में दूसरों को आपका अवतार, छोटा नाम और अंक दिखते हैं। प्रश्नोत्तरी की टीम को पूरा नाम, समय और उत्तर भी दिखते हैं।", "AI से आपकी बातचीत हमारे सर्वर पर नहीं सहेजी जाती। सुनना और पढ़कर सुनाना आमतौर पर एक बार डाउनलोड के बाद आपके फ़ोन पर चलता है।", "आप प्रोफ़ाइल से अपनी जानकारी डाउनलोड कर सकते हैं और अपना खाता खुद मिटा सकते हैं।"],
    sections: [
      { id: "who", heading: "ऐप कौन चलाता है", body: ["जिनालय जैन शिविरों के पंजीकरण, उपस्थिति, पढ़ाई और रोज़ की साधना में मदद करता है। यहाँ जिस संस्था का नाम है, वही तय करती है कि आपकी जानकारी का उपयोग कैसे हो, और वही इसके लिए ज़िम्मेदार है।"] },
      {
        id: "collect", heading: "हम क्या लेते हैं और क्यों", body: [
          { columns: ["क्या", "क्यों"], rows: [
            ["आपका नाम और सत्यापित ईमेल या मोबाइल नंबर", "खाता बनाने, लॉगिन कराने और आपकी मदद करने के लिए।"],
            ["जन्मतिथि", "यह जाँचने के लिए कि आप 18 साल या उससे बड़े हैं।"],
            ["भारत का राज्य और शहर", "आपकी प्रोफ़ाइल के लिए, और जगह न बताने पर पच्चक्खाण का समय निकालने के लिए।"],
            ["फ़ोटो, परिचय और दूसरा संपर्क, अगर आप जोड़ें", "आपकी प्रोफ़ाइल के लिए। दूसरे संपर्क से कभी लॉगिन नहीं होता।"],
            ["आपका अवतार और छोटा नाम, जैसे ‘आशा श.’", "ताकि प्रश्नोत्तरी और रैंकिंग में लोग फ़ोटो देखे बिना आपको पहचानें।"],
            ["बच्चे का नाम और समूह, अभिभावक का नंबर, उपस्थिति और रोज़ का तप। जन्म तिथि केवल तब जब दो बच्चों का नाम और नंबर एक जैसा हो", "ताकि आयोजक शिविर चला सकें और अभिभावक उसे देख सकें। शिविर चाहे, तो जुड़े अभिभावकों को अनुपस्थिति की सूचना भी मिलती है।"],
            ["प्रश्नोत्तरी के पंजीकरण, उत्तर, समय और अंक, और लाइव प्रश्नोत्तरी में आप कब जुड़े या इंटरनेट कब टूटा", "प्रश्नोत्तरी ठीक से चलाने और परिणाम दिखाने के लिए।"],
            ["आपके भेजे सुझाव या समस्या: विषय, आपका लिखा हुआ, समय, ऐप का संस्करण, पेज, फ़ोन या वेब, भाषा और हल्का या गहरा रूप। गड़बड़ी के बाद उसकी संख्या भी", "गड़बड़ी ठीक करने और ऐप को बेहतर बनाने के लिए। साथ में चैट, जगह या तस्वीर नहीं जाती।"],
            ["आपने किन दिनों अभ्यास किया और कितने AI उत्तर लिए", "आपके लगातार दिन दिखाने और AI उत्तर सबमें बराबर बाँटने के लिए।"],
            ["आपकी साधना, तपस्या, नवकार जाप की गिनती और चुनी हुई सेटिंग्स (भाषा, रंग, आराम)", "ताकि साधना और सेटिंग्स दूसरे डिवाइस पर साइन-इन करने पर भी आपके साथ रहें। इन्हें केवल आप देख सकते हैं।"],
            ["साधु जी और साध्वी जी (AI) क्या याद रखते हैं: किन विषयों पर बात हुई, कितनी गहराई से समझाना है और आपको क्या कहकर बुलाना है", "ताकि बात वहीं से आगे बढ़े जहाँ रुकी थी। आप इसे कभी भी देख सकते हैं, बंद कर सकते हैं या मिटा सकते हैं।"],
            ["रोज़ के रिमाइंडर का समय और ब्राउज़र का नोटिफ़िकेशन पता", "जो नोटिफ़िकेशन आपने चालू किए हैं, उन्हें भेजने के लिए।"],
            ["ज़रूरी काम, जैसे लॉगिन, सत्यापित संपर्क बदलना, उपस्थिति सहेजना, पुस्तकालय की चीज़ खोलना या AI से पूछना", "रिकॉर्ड सुरक्षित रखने और गलती ढूँढने के लिए। लॉग में काम, नाम और समय होता है, आपका लिखा हुआ कभी नहीं।"],
            ["ऐप के कौन से हिस्से काम में आते हैं, जैसे कोई पेज, प्रश्नोत्तरी, पुस्तक खुलना, साधना पूरी होना या माला पूरी होना, और ब्राउज़र का प्रकार", "यह जानने के लिए कि लोगों के क्या काम आता है और क्या सुधारना है। कौन सी पुस्तक खुली, क्या खोजा या क्या पूछा, यह हम कभी दर्ज नहीं करते। आपका खाता तभी दर्ज होता है जब जन्मतिथि के अनुसार आप 18 साल या उससे बड़े हों और किसी शिविर में अभिभावक न हों। बाकी सबकी केवल गिनती होती है, यह लिखे बिना कि वह कौन था।"],
            ["गड़बड़ियाँ, धीमे उत्तर और अस्वीकार हुए अनुरोध: क्या हुआ, किस पेज पर, ऐप का संस्करण और ब्राउज़र का प्रकार", "गड़बड़ी ढूँढकर ठीक करने और हमले पहचानने के लिए। लॉगिन होने पर आपका खाता दर्ज हो सकता है। आपका लिखा हुआ दर्ज नहीं होता।"],
            ["गलत कोड या अस्वीकार हुए अनुरोध के बाद, आपके इंटरनेट पते का छोटा किया हुआ रूप", "हमले पहचानने के लिए। यह छोटा रूप बहुत से फ़ोन का एक जैसा होता है।"],
            ["आपके इंटरनेट पते का बदला हुआ गुप्त रूप", "ताकि कोई बहुत ज़्यादा कोड न मँगा सके।"],
          ] },
          "यह जानकारी हम आपसे लेते हैं। केवल बच्चे का रिकॉर्ड और अभिभावक का नंबर आयोजक जोड़ते हैं।",
        ],
      },
      { id: "never", heading: "हम क्या नहीं करते", body: [["हम विज्ञापन नहीं दिखाते और जानकारी नहीं बेचते।", "दूसरी साइटों पर आप क्या करते हैं, यह हम नहीं देखते।", "आपकी जगह हम तक नहीं आती। वह आपके फ़ोन में रहती है।", "आपकी आवाज़ और AI से बातचीत हम अपने सर्वर पर नहीं सहेजते।", "हम आपके संपर्क या संदेश नहीं पढ़ते।"]] },
      {
        id: "seen", heading: "किसे क्या दिखता है", body: [
          { columns: ["किसे", "क्या दिखता है"], rows: [
            ["ऐप में केवल आपको", "आपकी फ़ोटो, परिचय, जन्मतिथि, जगह, रोज़ के रिमाइंडर, साधना, तपस्या, जाप की गिनती और सेटिंग्स।"],
            ["दूसरे खिलाड़ियों को", "आपका अवतार, छोटा नाम और अंक या स्थान। सभी प्रश्नोत्तरी की रैंकिंग में आप अपना नाम छिपा सकते हैं।"],
            ["प्रश्नोत्तरी की टीम (बनाने वाले और उसी ज़िम्मेदारी वाले साथी) और मुख्य व्यवस्थापक को", "आपका पूरा नाम, समय, उत्तर और अंक, उनकी डाउनलोड की हुई फ़ाइलों में भी। इन फ़ाइलों में फ़ोन नंबर या जन्मतिथि नहीं होती।"],
            ["शिविर प्रबंधकों को", "जिन शिविरों को वे सँभालते हैं उनके बच्चे, अभिभावक का नंबर, बच्चों के रिकॉर्ड, कुल गिनती और टीम के नाम। वे उपस्थिति और तप बच्चों के नाम के साथ डाउनलोड कर सकते हैं।"],
            ["दर्ज, सत्यापित नंबर वाले अभिभावक को", "अपने बच्चे के रिकॉर्ड, और शिविर ने लिखा हो तो संपर्क व्यक्ति का नाम और नंबर।"],
            ["केंद्रीय प्रबंधकों को", "हर शिविर के लिए वही जो शिविर प्रबंधक देखते हैं, साथ में प्रश्नोत्तरी के परिणाम और सभी खातों की सूची, जिसमें ईमेल और फ़ोन कुछ हद तक छिपे होते हैं।"],
            ["मुख्य व्यवस्थापक को", "वह सब जो केंद्रीय प्रबंधक देखते हैं, ऐप के उपयोग की कुल गिनती, बच्चों समेत नामों वाला गतिविधि लॉग, और भेजने वाले के नाम के साथ सुझाव।"],
          ] },
          "हमारा सर्वर सँभालने वाले कुछ लोग, कुछ ठीक करने या कानून मानने के लिए ज़रूरी होने पर, रखी हुई जानकारी तक पहुँच सकते हैं।",
        ],
      },
      {
        id: "quizzes", heading: "प्रश्नोत्तरी", body: [
          "समय और अंक सर्वर गिनता है। लाइव प्रश्नोत्तरी तय समय पर अपने आप शुरू होती है। 30 मिनट तक कोई न आए, तो वह रद्द हो जाती है।",
          "कुछ लाइव प्रश्नोत्तरी में गलत उत्तर या कम अंक पर खिलाड़ी बाहर हो जाता है। ऐप यह उन्हीं नियमों से करता है जो शुरू होने से पहले दिखते हैं। इंटरनेट टूटने पर छूटा एक प्रश्न माफ़ होता है। इसलिए हम दर्ज करते हैं कि इंटरनेट कब टूटा और कब लौटा।",
          "प्रश्नोत्तरी की टीम परिणाम डाउनलोड कर सकती है। डाउनलोड हो चुकी फ़ाइल हम नहीं मिटा सकते, इसलिए काम होने पर टीम उसे मिटा दे।",
        ],
      },
      {
        id: "ai", heading: "AI और आवाज़", body: [
          "इस ऐप के साधु जी और साध्वी जी एक AI सहायक हैं, असली साधु या साध्वी नहीं। हम आपका सवाल और हाल के 4 तक सवाल-जवाब एक AI सेवा को भेजते हैं, आपके नाम या खाते के बिना। याद रखना चालू हो, तो पहले के विषय और समझाने की गहराई भी भेजते हैं। कृपया चैट में निजी बातें न लिखें।",
          "बातचीत हमारे सर्वर पर नहीं सहेजी जाती। वह आपके ब्राउज़र में रहती है, जब तक आप टैब बंद न करें, लॉगआउट न करें या उसे न मिटाएँ। अगली बार के लिए हम केवल विषय, समझाने की गहराई और अभिवादन का नाम याद रखते हैं। वह नाम AI सेवा को कभी नहीं जाता। चैट के तीन बिंदुओं में आप यह सब देख, मिटा या बंद कर सकते हैं।",
          "उत्तर सुनने पर आवाज़ आमतौर पर आपके फ़ोन पर ही बनती है, एक बार आवाज़ मॉडल डाउनलोड होने के बाद। वह पाठ इस चरण में फ़ोन पर ही रहता है। ऑन-डिवाइस आवाज़ तैयार न हो, तो फ़ोन का अपना पाठक पढ़ता है।",
          "बोलकर पूछने पर पहचन आमतौर पर आपके फ़ोन पर ही चलती है, एक बार स्पीच मॉडल डाउनलोड होने के बाद। इस अनुमान के लिए आवाज़ बाहर नहीं भेजी जाती। मॉडल तैयार न हो या विफल हो, तो ब्राउज़र लिख सकता है (वह अपनी कंपनी की ऑनलाइन सेवा का उपयोग कर सकता है), और हमें केवल लिखा हुआ मिलता है। वे उपलब्ध न हों तो एक छोटी रिकॉर्डिंग हमारी सुनने वाली सेवा पर जा सकती है, ताकि केवल लिखा हुआ लौटे; रिकॉर्डिंग रखी नहीं जाती।",
          "प्रश्नोत्तरी की टीम भी प्रश्न सुझाने या अनुवाद के लिए AI का उपयोग कर सकती है। AI से भूल हो सकती है। वह साधु जी, साध्वी जी, शिक्षक या डॉक्टर की जगह नहीं ले सकता।",
        ],
      },
      {
        id: "helpers", heading: "हमारी मदद करने वाली सेवाएँ", body: [
          "कुछ कामों के लिए हम दूसरी सेवाओं का उपयोग करते हैं। हर सेवा को केवल ज़रूरत भर की जानकारी मिलती है।",
          { columns: ["सेवा", "उसे क्या मिलता है"], rows: [
            ["सर्वर और बैकअप", "ऐप में रखी हुई जानकारी।"],
            ["ईमेल सेवा", "आपका ईमेल पता और लॉगिन कोड।"],
            ["SMS सेवा, अगर फ़ोन से लॉगिन चालू हो", "आपका मोबाइल नंबर और लॉगिन कोड।"],
            ["AI सेवा", "सवाल, हाल की बातचीत और याद रखे गए विषय व गहराई, आपके नाम के बिना।"],
            ["फ़ोन पर आवाज़ मॉडल (पहली बार)", "आपके फ़ोन पर डाउनलोड; इसके बाद सुनना और पढ़कर सुनाना वहीं चलता है।"],
            ["सुनने वाली सेवा (जब और कोई रास्ता न हो)", "आपके बोले सवाल की छोटी रिकॉर्डिंग, केवल जब ऑन-डिवाइस और ब्राउज़र पहचान उपलब्ध न हों। हम लिखा हुआ रखते हैं, रिकॉर्डिंग नहीं।"],
            ["Google, Apple, Mozilla या Microsoft की नोटिफ़िकेशन सेवा", "आपके ब्राउज़र को भेजा गया नोटिफ़िकेशन।"],
            ["YouTube, जब आप YouTube वीडियो चलाएँ", "जो YouTube अपनी गोपनीयता नीति के अनुसार लेता है। हम उसका कम कुकी वाला प्लेयर लगाते हैं।"],
          ] },
          "कानून के अनुसार ज़रूरी होने पर हम सरकारी अधिकारियों को भी जानकारी दे सकते हैं।",
        ],
      },
      {
        id: "children", heading: "बच्चे", body: [
          "खाते केवल बड़ों के लिए हैं। बच्चे का रिकॉर्ड आयोजक बनाते हैं। इसमें बच्चे का नाम, अभिभावक का मोबाइल नंबर, उपस्थिति और तप होता है। इसमें बच्चे की फ़ोटो नहीं होती। हम बच्चों को विज्ञापन नहीं दिखाते और उनके व्यवहार पर नज़र नहीं रखते। अभिभावक का फ़ोन बच्चे के हाथ में हो सकता है, इसलिए अभिभावक ऐप में क्या खोलते हैं, इसकी केवल गिनती होती है। वह उनके खाते के साथ कभी दर्ज नहीं होता।",
          "बच्चे को जोड़ने से पहले आयोजक को अभिभावक की सहमति लेनी चाहिए। ऐप अभी इसकी जाँच अपने आप नहीं करता।",
          "दर्ज और सत्यापित मोबाइल नंबर से जो लॉगिन करता है, उसे बच्चा दिखता है। नंबर गलत हो, तो वह व्यक्ति बता सकता है कि बच्चा उसका नहीं है। फिर बच्चा उससे छिप जाता है और आयोजक नंबर जाँचते हैं।",
          "अभिभावक शिविर के आयोजक से, या इस पेज के संपर्क पर, बच्चे का रिकॉर्ड देखने, सुधारने, मिटाने या उसका उपयोग रोकने को कह सकते हैं।",
        ],
      },
      {
        id: "device", heading: "आपके फ़ोन में क्या रहता है", body: [
          "रंग, भाषा, सेटिंग्स, साधना, तपस्या और जाप की गिनती की एक कॉपी आपके ब्राउज़र में भी रहती है, ताकि ऐप बिना इंटरनेट के चले। साइन-इन होने पर वही रिकॉर्ड आपके खाते में रहते हैं और दूसरे डिवाइस पर वापस आ जाते हैं। सामायिक का टाइमर, सहेजी पुस्तकें, पढ़ने की जगह और मोटे तौर पर आपकी जगह केवल इसी ब्राउज़र में रहती है। ब्राउज़र का डेटा मिटाने पर स्थानीय कॉपी हट जाती है। उसी फ़ोन और ब्राउज़र को चलाने वाला व्यक्ति इन्हें देख सकता है।",
          "डाउनलोड की हुई पुस्तकें इस ब्राउज़र में केवल आपके खाते के लिए रहती हैं। लॉगआउट करने, खाता मिटाने, पुस्तक खोलने का अधिकार हटने या किसी और के लॉगिन करने पर वे हट जाती हैं। आपका लॉगिन आख़िरी बार जाँचे जाने के 7 दिन बाद तक वे बिना इंटरनेट के खुलती हैं। उनके साथ आपका नाम भी रखा जाता है, ताकि ऐप आपको पहचान सके।",
          "जो सुझाव आपने अभी नहीं भेजा, वह इसी फ़ोन में रहता है, जब तक आप उसे भेजें, हटाएँ या यहाँ अपना खाता मिटाएँ। लॉगआउट करने पर वह नहीं हटता।",
          "हम केवल लॉगिन के लिए ज़रूरी कुकी रखते हैं। नज़र रखने वाली कोई कुकी नहीं है। जो गिनती और गड़बड़ियाँ अभी भेजी नहीं जा सकीं, वे 7 दिन तक इस ब्राउज़र में रुकी रहती हैं।",
        ],
      },
      {
        id: "kept", heading: "जानकारी कब तक रहती है", body: [
          { columns: ["क्या", "कब तक"], rows: [
            ["लॉगिन कोड", "5 मिनट चलता है। हम केवल उसका बदला हुआ गुप्त रूप रखते हैं।"],
            ["आपके ईमेल या नंबर पर कोड भेजने का रिकॉर्ड", "आपके खाता मिटाने तक। खाता बनाना पूरा न किया हो, तो हमसे इसे हटाने को कहें।"],
            ["लॉगिन", "24 घंटे, या आपके लॉगआउट करने तक।"],
            ["प्रोफ़ाइल, फ़ोटो, प्रश्नोत्तरी के उत्तर, साधना, तपस्या, जाप की गिनती और सेटिंग्स", "जब तक आप उन्हें न बदलें या खाता न मिटाएँ।"],
            ["आपके भेजे सुझाव", "एक साल तक, या आपके खाता मिटाने तक।"],
            ["साधु जी और साध्वी जी (AI) जो याद रखते हैं", "जब तक आप उसे न मिटाएँ, बंद न करें या खाता न मिटाएँ।"],
            ["बच्चे की उपस्थिति और तप", "जब तक शिविर को ज़रूरत हो। अभिभावक मिटाने को कह सकते हैं।"],
            ["अभिभावक का नंबर", "जब तक आयोजक उसे बदलें या हटाएँ नहीं।"],
            ["गतिविधि लॉग", "365 दिन।"],
            ["ऐप के कौन से हिस्से काम में आते हैं", "खाते के साथ दर्ज हो तो 90 दिन। रोज़ की गिनती, बिना किसी खाते के, 2 साल।"],
            ["गड़बड़ियाँ, धीमे उत्तर, अस्वीकार हुए अनुरोध और छोटे किए हुए इंटरनेट पते", "30 दिन।"],
            ["सूचनाएँ", "30 दिन दिखती हैं।"],
            ["नोटिफ़िकेशन का पता", "जब तक आप नोटिफ़िकेशन बंद न करें, लॉगआउट न करें या वह पता काम करना बंद न कर दे।"],
            ["बैकअप कॉपी", "मिटाई हुई जानकारी बैकअप में तब तक रह सकती है जब तक वह बैकअप बदला न जाए।"],
          ] },
        ],
      },
      { id: "security", heading: "हम इसे कैसे सँभालते हैं", body: [["कोई पासवर्ड नहीं है जो चोरी हो। लॉगिन कोड थोड़ी देर चलते हैं और गुप्त रूप में ही रखे जाते हैं।", "हर व्यक्ति को वही दिखता है जो उसकी ज़िम्मेदारी में है। सर्वर हर बार इसकी जाँच करता है।", "उपस्थिति और ज़िम्मेदारी में बदलाव दर्ज होते हैं।", "आप प्रोफ़ाइल से अपने दूसरे डिवाइस लॉगआउट कर सकते हैं।"], "कोई भी व्यवस्था पूरी तरह सुरक्षित नहीं होती। लॉगिन कोड किसी को न बताएँ और साझा फ़ोन पर लॉगआउट करें।"] },
      {
        id: "rights", heading: "आपके अधिकार", body: [
          ["अपनी जानकारी प्रोफ़ाइल में देखें और सुधारें। बच्चे के रिकॉर्ड के लिए आयोजक से कहें।", "‘मेरी जानकारी डाउनलोड करें’ से अपनी प्रोफ़ाइल और भेजे हुए सुझाव लें। जो उस फ़ाइल में न हो, वह हमसे माँगें।", "प्रोफ़ाइल या ‘खाता मिटाएँ’ पेज से अपना खाता मिटाएँ।", "सहमति कभी भी वापस लें: अनुमति बंद करें, फ़ोटो हटाएँ या खाता मिटाएँ। उससे पहले का काम कानूनी रूप से सही रहता है।", "किसी को नामित करें जो आपकी मृत्यु होने पर या आपके असमर्थ होने पर ये अधिकार इस्तेमाल कर सके।", "शिकायत करें। पहले हमें लिखें, हम जल्द से जल्द उत्तर देंगे।"],
          "हमारे उत्तर से बात न बने, तो भारतीय डेटा संरक्षण बोर्ड (Data Protection Board of India) में शिकायत कर सकते हैं, जब वह शिकायतें लेना शुरू करे।",
        ],
      },
      { id: "breach", heading: "अगर कोई गड़बड़ हो जाए", body: ["आपकी जानकारी लीक हो या खो जाए, तो हम आपको ऐप में या आपके सत्यापित संपर्क पर बताएँगे। हम बताएँगे कि क्या हुआ, आप पर क्या असर हो सकता है और आप क्या करें। कानून के अनुसार ज़रूरी होने पर हम सरकारी अधिकारियों को भी बताएँगे।"] },
      { id: "abroad", heading: "भारत के बाहर", body: ["ऊपर लिखी कुछ सेवाओं के कंप्यूटर भारत के बाहर हो सकते हैं। हम उन्हें केवल वही भेजते हैं जो इस पेज पर लिखा है, और भारत सरकार की तय की हुई सीमाएँ मानते हैं।"] },
      { id: "changes", heading: "इस पेज में बदलाव", body: ["नीति बदलने पर हम उसका संस्करण और तारीख बदलते हैं। ज़रूरी बदलाव हम ऐप की घंटी में सूचना देकर बताएँगे, और जहाँ आपकी सहमति चाहिए वहाँ फिर पूछेंगे।"] },
      { id: "contact", heading: "संपर्क", body: ["अपनी जानकारी से जुड़े सवाल, अनुरोध या शिकायत के लिए यहाँ लिखें।"] },
    ],
  },
  hinglish: {
    title: "Privacy policy", intro: "Jinalya aapke aur aapke parivar ke baare mein kya jaanta hai, kyun, aur aap kya kar sakte hain, yeh is page par likha hai.",
    short: ["Hum wahi jaankari lete hain jiski app ko zaroorat hai. Koi ads nahi, aur hum aapki details nahi bechte.", "Accounts badon ke liye hain. Bachche ka record sirf us Shivir ke organizers aur saved, verified number wale parent dekhte hain.", "Quizzes mein doosron ko aapka avatar, chhota naam aur score dikhta hai. Quiz team ko poora naam, time aur answers bhi dikhte hain.", "AI chat hamare server par save nahi hoti. Sunna aur padhkar sunana aksar ek baar download ke baad aapke phone par chalta hai.", "Aap Profile se apni details download kar sakte hain aur apna account khud delete kar sakte hain."],
    sections: [
      { id: "who", heading: "App kaun chalata hai", body: ["Jinalya Jain Shiviron ke registration, attendance, padhai aur roz ki sadhana mein madad karta hai. Yahan jis sanstha ka naam hai, wahi tay karti hai ki aapki details kaise use hon, aur wahi iske liye zimmedar hai."] },
      {
        id: "collect", heading: "Hum kya lete hain aur kyun", body: [
          { columns: ["Kya", "Kyun"], rows: [
            ["Aapka naam aur verified email ya mobile number", "Account banane, sign-in karane aur aapki madad karne ke liye."],
            ["Date of birth", "Yeh check karne ke liye ki aap 18 saal ya usse bade hain."],
            ["India ka state aur city", "Aapki profile ke liye, aur location na dene par pachkhan ka samay nikalne ke liye."],
            ["Photo, parichay aur doosra contact, agar aap jodein", "Aapki profile ke liye. Doosre contact se kabhi sign-in nahi hota."],
            ["Aapka avatar aur chhota naam, jaise ‘Asha S.’", "Taaki quizzes aur ranking mein log photo dekhe bina aapko pehchaanein."],
            ["Bachche ka naam aur group, parent ka number, attendance aur roz ka Tap. Birth date sirf tab jab do bachchon ka naam aur number ek jaisa ho", "Taaki organizers Shivir chala sakein aur parents use dekh sakein. Shivir chahe to linked parents ko absence ka notice bhi milta hai."],
            ["Quiz ke registrations, answers, time aur scores, aur live quiz mein aap kab jude ya internet kab toota", "Quiz theek se chalane aur results dikhane ke liye."],
            ["Aapka bheja feedback: vishay, aapka likha hua, time, app ka version, page, phone ya web, bhasha aur light ya dark. Error ke baad uska number bhi", "Fault theek karne aur app ko behtar banane ke liye. Saath mein chat, location ya tasveer nahi jaati."],
            ["Aapne kin dinon practice ki aur kitne AI replies liye", "Aapki streak dikhane aur AI replies sabme barabar baantne ke liye."],
            ["Aapki sadhana, tapasya, Navkar jaap ki ginti aur chuni hui settings (bhasha, theme, comfort)", "Taaki aapki practice aur preferences doosre device par sign-in karne par bhi aapke saath rahein. Inhe sirf aap dekh sakte hain."],
            ["Sadhu ji aur Sadhvi ji (AI) kya yaad rakhte hain: kin topics par baat hui, kitni gehraai se samjhana hai aur aapko kya kehkar bulana hai", "Taaki baat wahin se aage badhe jahan ruki thi. Aap ise kabhi bhi dekh sakte hain, band kar sakte hain ya mita sakte hain."],
            ["Roz ke reminders ka time aur browser ka notification address", "Jo notifications aapne on kiye hain, unhe bhejne ke liye."],
            ["Zaroori kaam, jaise sign-in, verified contact badalna, attendance save karna, library ki cheez kholna ya AI se poochna", "Records safe rakhne aur galti dhoondhne ke liye. Log mein kaam, naam aur time hota hai, aapka likha hua kabhi nahi."],
            ["App ke kaun se hisse use hote hain, jaise koi page, quiz, book khulna, sadhana poori hona ya mala poori hona, aur browser ka type", "Yeh jaanne ke liye ki logon ke kya kaam aata hai aur kya sudhaarna hai. Kaun si book khuli, kya search kiya ya kya poocha, yeh hum kabhi record nahi karte. Aapka account tabhi record hota hai jab date of birth ke hisaab se aap 18 saal ya usse bade hon aur kisi Shivir mein parent na hon. Baaki sabki sirf ginti hoti hai, yeh likhe bina ki woh kaun tha."],
            ["Faults, slow answers aur refuse hui requests: kya hua, kis page par, app ka version aur browser ka type", "Fault dhoondhkar theek karne aur attacks pehchaanne ke liye. Sign-in hone par aapka account record ho sakta hai. Aapka likha hua record nahi hota."],
            ["Galat code ya refuse hui request ke baad, aapke internet address ka chhota kiya hua roop", "Attacks pehchaanne ke liye. Yeh chhota roop bahut se phones ka ek jaisa hota hai."],
            ["Aapke internet address ka badla hua secret roop", "Taaki koi bahut zyada codes na manga sake."],
          ] },
          "Yeh details hum aapse lete hain. Sirf bachche ka record aur parent ka number organizer jodte hain.",
        ],
      },
      { id: "never", heading: "Hum kya nahi karte", body: [["Hum ads nahi dikhate aur details nahi bechte.", "Doosri sites par aap kya karte hain, yeh hum nahi dekhte.", "Aapki location hum tak nahi aati. Woh aapke phone mein rehti hai.", "Aapki awaaz aur AI chat hum apne server par save nahi karte.", "Hum aapke contacts ya messages nahi padhte."]] },
      {
        id: "seen", heading: "Kise kya dikhta hai", body: [
          { columns: ["Kise", "Kya dikhta hai"], rows: [
            ["App mein sirf aapko", "Aapki photo, parichay, date of birth, jagah, roz ke reminders, sadhana, tapasya, jaap ki ginti aur settings."],
            ["Doosre players ko", "Aapka avatar, chhota naam aur score ya rank. Sabhi quizzes ki ranking mein aap apna naam chhupa sakte hain."],
            ["Quiz team (banane wale aur usi role wale saathi) aur super admins ko", "Aapka poora naam, time, answers aur score, unki download ki hui files mein bhi. In files mein phone number ya date of birth nahi hoti."],
            ["Shivir managers ko", "Jin Shivirs ko woh sambhalte hain unke bachche, parent ka number, bachchon ke records, kul ginti aur team ke naam. Woh attendance aur Tap bachchon ke naam ke saath download kar sakte hain."],
            ["Saved, verified number wale parent ko", "Apne bachche ke records, aur Shivir ne likha ho to contact person ka naam aur number."],
            ["Central managers ko", "Har Shivir ke liye wahi jo Shivir managers dekhte hain, saath mein quiz results aur sabhi accounts ki list, jisme email aur phone kuch chhupe hote hain."],
            ["Super admins ko", "Woh sab jo Central managers dekhte hain, app ke use ki kul ginti, bachchon samet naam wala activity log, aur bhejne wale ke naam ke saath feedback."],
          ] },
          "Hamara server sambhalne wale kuch log, kuch theek karne ya kanoon maanne ke liye zaroori hone par, rakhi hui details tak pahunch sakte hain.",
        ],
      },
      {
        id: "quizzes", heading: "Quizzes", body: [
          "Time aur score server ginta hai. Live quiz tay samay par apne aap shuru hota hai. 30 minute tak koi na aaye, to woh cancel ho jaata hai.",
          "Kuch live quizzes mein galat answer ya kam score par player bahar ho jaata hai. App yeh unhi rules se karta hai jo shuru hone se pehle dikhte hain. Internet tootne par chhoota ek sawaal maaf hota hai. Isliye hum record karte hain ki internet kab toota aur kab lauta.",
          "Quiz team results download kar sakti hai. Download ho chuki file hum delete nahi kar sakte, isliye kaam hone par team use delete kar de.",
        ],
      },
      {
        id: "ai", heading: "AI aur awaaz", body: [
          "Is app ke Sadhu ji aur Sadhvi ji ek AI helper hain, asli Sadhu ya Sadhvi nahi. Hum aapka sawaal aur haal ke 4 tak sawaal-jawaab ek AI service ko bhejte hain, aapke naam ya account ke bina. Yaad rakhna on ho, to pehle ke topics aur samjhane ki gehraai bhi bhejte hain. Please chat mein private baatein na likhein.",
          "Chat hamare server par save nahi hoti. Woh aapke browser mein rehti hai, jab tak aap tab band na karein, sign out na karein ya use delete na karein. Agli baar ke liye hum sirf topics, samjhane ki gehraai aur greeting ka naam yaad rakhte hain. Woh naam AI service ko kabhi nahi jaata. Chat ke teen dots mein aap yeh sab dekh, mita ya off kar sakte hain.",
          "Answer sunne par awaaz aksar aapke phone par hi banti hai, ek baar voice model download hone ke baad. Woh text is step mein phone par hi rehta hai. On-device awaaz taiyaar na ho, to phone ka apna reader padhta hai.",
          "Bolkar poochne par pehchaan aksar aapke phone par hi chalti hai, ek baar speech model download hone ke baad. Is inference ke liye audio bahar nahi bheja jaata. Model taiyaar na ho ya fail ho, to browser likh sakta hai (woh apni company ki online service use kar sakta hai), aur hume sirf text milta hai. Yeh available na hon to ek chhoti recording hamari listen service par ja sakti hai, taaki sirf text aaye; recording rakhi nahi jaati.",
          "Quiz team bhi sawaal suggest karne ya translate karne ke liye AI use kar sakti hai. AI se galti ho sakti hai. Woh Sadhu ji, Sadhvi ji, teacher ya doctor ki jagah nahi le sakta.",
        ],
      },
      {
        id: "helpers", heading: "Hamari madad karne wali services", body: [
          "Kuch kaamon ke liye hum doosri services use karte hain. Har service ko sirf zaroorat bhar ki details milti hain.",
          { columns: ["Service", "Use kya milta hai"], rows: [
            ["Server aur backup", "App mein rakhi hui details."],
            ["Email service", "Aapka email address aur sign-in code."],
            ["SMS service, agar phone sign-in on ho", "Aapka mobile number aur sign-in code."],
            ["AI service", "Sawaal, haal ki chat aur yaad rakhe gaye topics va gehraai, aapke naam ke bina."],
            ["Phone par voice models (pehli baar)", "Aapke device par download; uske baad sunna aur padhkar sunana wahin chalta hai."],
            ["Listen service (jab aur koi raasta na ho)", "Aapke bole sawaal ki chhoti recording, sirf jab on-device aur browser pehchaan available na hon. Hum text rakhte hain, recording nahi."],
            ["Google, Apple, Mozilla ya Microsoft ki notification service", "Aapke browser ko bheja gaya notification."],
            ["YouTube, jab aap YouTube video chalayein", "Jo YouTube apni privacy policy ke hisaab se leta hai. Hum uska kam cookie wala player lagate hain."],
          ] },
          "Kanoon ke hisaab se zaroori hone par hum sarkari adhikariyon ko bhi details de sakte hain.",
        ],
      },
      {
        id: "children", heading: "Bachche", body: [
          "Accounts sirf badon ke liye hain. Bachche ka record organizer banate hain. Isme bachche ka naam, parent ka mobile number, attendance aur Tap hota hai. Isme bachche ki photo nahi hoti. Hum bachchon ko ads nahi dikhate aur unke behaviour par nazar nahi rakhte. Parent ka phone bachche ke haath mein ho sakta hai, isliye parent app mein kya kholte hain, iski sirf ginti hoti hai. Woh unke account ke saath kabhi record nahi hota.",
          "Bachche ko jodne se pehle organizer ko parent ki sehmati leni chahiye. App abhi iski jaanch apne aap nahi karta.",
          "Save kiye hue aur verified mobile number se jo sign in karta hai, use bachcha dikhta hai. Number galat ho, to woh vyakti bata sakta hai ki bachcha uska nahi hai. Phir bachcha usse chhup jaata hai aur organizer number check karte hain.",
          "Parent Shivir ke organizer se, ya is page ke contact par, bachche ka record dekhne, sudhaarne, delete karne ya uska use rokne ko keh sakte hain.",
        ],
      },
      {
        id: "device", heading: "Aapke phone mein kya rehta hai", body: [
          "Theme, bhasha, settings, sadhana, tapasya aur jaap ki ginti ki ek copy aapke browser mein bhi rehti hai, taaki app offline chale. Sign-in hone par wahi records aapke account mein rehte hain aur doosre devices par wapas aa jaate hain. Samayik ka timer, saved books, padhne ki jagah aur mote taur par aapki location sirf is browser mein rehti hai. Browser ka data clear karne par local copies hat jaati hain. Usi phone aur browser ko chalane wala vyakti inhe dekh sakta hai.",
          "Download ki hui books is browser mein sirf aapke account ke liye rehti hain. Sign out karne, account delete karne, book kholne ka adhikaar hatne ya kisi aur ke sign in karne par woh hat jaati hain. Aapka login aakhri baar check hone ke 7 din baad tak woh bina internet ke khulti hain. Unke saath aapka naam bhi rakha jaata hai, taaki app aapko pehchaan sake.",
          "Jo feedback aapne abhi nahi bheja, woh isi phone mein rehta hai, jab tak aap use bhejein, hatayein ya yahan apna account delete karein. Sign out karne par woh nahi hatta.",
          "Hum sirf sign-in ke liye zaroori cookies rakhte hain. Nazar rakhne wali koi cookie nahi hai. Jo ginti aur faults abhi bheje nahi ja sake, woh 7 din tak is browser mein ruke rehte hain.",
        ],
      },
      {
        id: "kept", heading: "Details kab tak rehti hain", body: [
          { columns: ["Kya", "Kab tak"], rows: [
            ["Sign-in code", "5 minute chalta hai. Hum sirf uska badla hua secret roop rakhte hain."],
            ["Aapke email ya number par code bhejne ka record", "Aapke account delete karne tak. Account banana poora na kiya ho, to humse ise hatane ko kahein."],
            ["Login", "24 ghante, ya aapke sign out karne tak."],
            ["Profile, photo, quiz answers, sadhana, tapasya, jaap counts aur settings", "Jab tak aap unhe na badlein ya account delete na karein."],
            ["Aapka bheja feedback", "Ek saal tak, ya aapke account delete karne tak."],
            ["Sadhu ji aur Sadhvi ji (AI) jo yaad rakhte hain", "Jab tak aap use na mitayein, off na karein ya account delete na karein."],
            ["Bachche ki attendance aur Tap", "Jab tak Shivir ko zaroorat ho. Parent delete karne ko keh sakte hain."],
            ["Parent ka number", "Jab tak organizer use badlein ya hatayein nahi."],
            ["Activity log", "365 din."],
            ["App ke kaun se hisse use hote hain", "Account ke saath record ho to 90 din. Roz ki ginti, bina kisi account ke, 2 saal."],
            ["Faults, slow answers, refuse hui requests aur chhote kiye hue internet addresses", "30 din."],
            ["Notices", "30 din dikhte hain."],
            ["Notification address", "Jab tak aap notifications off na karein, sign out na karein ya woh address kaam karna band na kar de."],
            ["Backup copy", "Delete ki hui details backup mein tab tak reh sakti hain jab tak woh backup badla na jaaye."],
          ] },
        ],
      },
      { id: "security", heading: "Hum ise kaise sambhalte hain", body: [["Koi password nahi hai jo chori ho. Sign-in codes thodi der chalte hain aur secret roop mein hi rakhe jaate hain.", "Har vyakti ko wahi dikhta hai jo uske role mein hai. Server har baar iski jaanch karta hai.", "Attendance aur roles ke badlaav record hote hain.", "Aap Profile se apne doosre devices sign out kar sakte hain."], "Koi bhi system poori tarah safe nahi hota. Sign-in code kisi ko na batayein aur shared phone par sign out karein."] },
      {
        id: "rights", heading: "Aapke adhikaar", body: [
          ["Apni details Profile mein dekhein aur sudhaarein. Bachche ke record ke liye organizer se kahein.", "‘Meri details download karein’ se apni profile aur bheje hue feedback lein. Jo us file mein na ho, woh humse maangein.", "Profile ya ‘Account delete karein’ page se apna account delete karein.", "Consent kabhi bhi wapas lein: permission off karein, photo hatayein ya account delete karein. Usse pehle ka kaam kanooni roop se sahi rehta hai.", "Kisi ko nominate karein jo aapki mrityu hone par ya aapke asamarth hone par yeh adhikaar use kar sake.", "Shikayat karein. Pehle hume likhein, hum jald se jald jawaab denge."],
          "Hamare jawaab se baat na bane, to Data Protection Board of India mein shikayat kar sakte hain, jab woh shikayatein lena shuru kare.",
        ],
      },
      { id: "breach", heading: "Agar koi gadbad ho jaaye", body: ["Aapki details leak hon ya kho jaayein, to hum aapko app mein ya aapke verified contact par batayenge. Hum batayenge ki kya hua, aap par kya asar ho sakta hai aur aap kya karein. Kanoon ke hisaab se zaroori hone par hum sarkari adhikariyon ko bhi batayenge."] },
      { id: "abroad", heading: "India ke bahar", body: ["Upar likhi kuch services ke computers India ke bahar ho sakte hain. Hum unhe sirf wahi bhejte hain jo is page par likha hai, aur Bharat sarkar ki tay ki hui seemayein maante hain."] },
      { id: "changes", heading: "Is page mein badlaav", body: ["Policy badalne par hum uska version aur date badalte hain. Zaroori badlaav hum app ki bell mein notice dekar batayenge, aur jahan aapki consent chahiye wahan phir poochenge."] },
      { id: "contact", heading: "Contact", body: ["Apni details se jude sawaal, request ya shikayat ke liye yahan likhein."] },
    ],
  },
};

// The page Google Play asks for. It has to work without the app and without signing in.
export const deletionText: Record<Locale, Policy> = {
  en: {
    title: "Delete your Jinalya account", intro: "You can delete your account yourself. You do not need to install the app: any phone or computer browser works.",
    short: [],
    sections: [
      { id: "steps", heading: "Do it yourself", body: [["Open this website and sign in with your email or mobile number.", "Open your Profile. It is behind your picture at the top right.", "Choose “Delete my account” and follow the steps. If you signed in more than 10 minutes ago, you enter a new code first, so we know it is you."], "Want to remove only your photo? Tap your picture in your Profile and choose “Remove photo”. You keep your account."] },
      { id: "ask", heading: "If you can’t sign in", body: ["Write to the contact below from the email address of your account, or give the mobile number you used. Ask us to delete your Jinalya account. We will first check that it is yours. Never send your sign-in code."] },
      { id: "deleted", heading: "What is deleted", body: [["Your profile, contacts, date of birth, place, and photo", "Your logins on all devices", "Your quiz registrations, answers, and scores", "Your sadhana, tapasya, jaap counts, and synced settings", "Your links to children, and your number where it is saved with a child", "Your feedback messages", "What Sadhu ji and Sadhvi ji (AI) remember", "Your notifications and reminders", "The records of which parts of the app you used"], "This happens at once and can’t be undone. Downloads and unsent feedback are also removed from the phone you use to delete the account. On other phones, clear the browser’s data."] },
      { id: "kept", heading: "What stays", body: [["Work you did for a Shivir, such as attendance you saved or a quiz you wrote. Your name is removed from it.", "Entries in the activity log, without your name, for up to 365 days from when they were made.", "Records of faults and refused requests, without your account, for up to 30 days, and daily counts that name nobody.", "A child’s record. It belongs to the Shivir, so ask its organizer to correct or delete it.", "Copies in backups, until those backups are replaced.", "Result files that the quiz team already downloaded."], "The last super admin can’t delete their account. The person who runs the server must add another one first."] },
      { id: "contact", heading: "Contact", body: ["Write here if you need help."] },
    ],
  },
  hi: {
    title: "अपना जिनालय खाता मिटाएँ", intro: "आप अपना खाता खुद मिटा सकते हैं। ऐप इंस्टॉल करना ज़रूरी नहीं है। फ़ोन या कंप्यूटर का कोई भी ब्राउज़र चलेगा।",
    short: [],
    sections: [
      { id: "steps", heading: "खुद मिटाएँ", body: [["यह वेबसाइट खोलें और अपने ईमेल या मोबाइल नंबर से लॉगिन करें।", "प्रोफ़ाइल खोलें। वह ऊपर दाईं ओर आपकी तस्वीर के पीछे है।", "“मेरा खाता मिटाएँ” चुनें और आगे के चरण पूरे करें। लॉगिन किए 10 मिनट से ज़्यादा हो गए हों, तो पहले नया कोड डालें, ताकि पक्का हो कि यह आप ही हैं।"], "केवल फ़ोटो हटानी है? प्रोफ़ाइल में अपनी तस्वीर दबाएँ और “फ़ोटो हटाएँ” चुनें। आपका खाता बना रहेगा।"] },
      { id: "ask", heading: "अगर लॉगिन नहीं हो रहा", body: ["अपने खाते वाले ईमेल से नीचे दिए संपर्क पर लिखें, या वह मोबाइल नंबर बताएँ जिससे खाता बनाया था। लिखें कि आपका जिनालय खाता मिटाना है। हम पहले जाँचेंगे कि खाता आपका ही है। लॉगिन कोड कभी न भेजें।"] },
      { id: "deleted", heading: "क्या मिट जाता है", body: [["आपकी प्रोफ़ाइल, संपर्क, जन्मतिथि, जगह और फ़ोटो", "सभी डिवाइस पर आपका लॉगिन", "प्रश्नोत्तरी के पंजीकरण, उत्तर और अंक", "आपकी साधना, तपस्या, जाप की गिनती और सहेजी सेटिंग्स", "बच्चों से आपका जुड़ाव, और बच्चे के साथ लिखा आपका नंबर", "आपके भेजे सुझाव", "साधु जी और साध्वी जी (AI) की याद रखी बातें", "आपके नोटिफ़िकेशन और रिमाइंडर", "आपने ऐप के कौन से हिस्से खोले, इसका रिकॉर्ड"], "यह तुरंत होता है और वापस नहीं आ सकता। जिस फ़ोन से खाता मिटाएँगे, उससे डाउनलोड और न भेजे हुए सुझाव भी हट जाते हैं। दूसरे फ़ोन पर ब्राउज़र का डेटा मिटाएँ।"] },
      { id: "kept", heading: "क्या रहता है", body: [["शिविर के लिए किया आपका काम, जैसे सहेजी हुई उपस्थिति या बनाई हुई प्रश्नोत्तरी। उससे आपका नाम हट जाता है।", "गतिविधि लॉग की बातें, आपके नाम के बिना, दर्ज होने से 365 दिन तक।", "गड़बड़ियों और अस्वीकार हुए अनुरोधों के रिकॉर्ड, आपके खाते के बिना, 30 दिन तक, और रोज़ की गिनती जिसमें किसी का नाम नहीं होता।", "बच्चे का रिकॉर्ड। वह शिविर का है, इसलिए उसे सुधारने या मिटाने के लिए आयोजक से कहें।", "बैकअप की कॉपी, जब तक वह बैकअप बदला न जाए।", "परिणाम की वे फ़ाइलें जो प्रश्नोत्तरी की टीम पहले ही डाउनलोड कर चुकी है।"], "आखिरी मुख्य व्यवस्थापक अपना खाता नहीं मिटा सकते। पहले सर्वर सँभालने वाले व्यक्ति को एक और मुख्य व्यवस्थापक जोड़ना होगा।"] },
      { id: "contact", heading: "संपर्क", body: ["मदद चाहिए तो यहाँ लिखें।"] },
    ],
  },
  hinglish: {
    title: "Apna Jinalya account delete karein", intro: "Aap apna account khud delete kar sakte hain. App install karna zaroori nahi hai. Phone ya computer ka koi bhi browser chalega.",
    short: [],
    sections: [
      { id: "steps", heading: "Khud delete karein", body: [["Yeh website kholein aur apne email ya mobile number se sign-in karein.", "Profile kholein. Woh upar daayin taraf aapki tasveer ke peeche hai.", "“Mera account delete karein” chunein aur aage ke steps poore karein. Sign-in kiye 10 minute se zyada ho gaye hon, to pehle naya code daalein, taaki pakka ho ki yeh aap hi hain."], "Sirf photo hatani hai? Profile mein apni tasveer dabayein aur “Photo hataayein” chunein. Aapka account bana rahega."] },
      { id: "ask", heading: "Agar sign-in nahi ho raha", body: ["Apne account wale email se neeche diye contact par likhein, ya woh mobile number batayein jisse account banaya tha. Likhein ki aapka Jinalya account delete karna hai. Hum pehle check karenge ki account aapka hi hai. Sign-in code kabhi na bhejein."] },
      { id: "deleted", heading: "Kya delete ho jaata hai", body: [["Aapki profile, contacts, date of birth, jagah aur photo", "Sabhi devices par aapka login", "Quiz ke registrations, answers aur scores", "Aapki sadhana, tapasya, jaap counts aur synced settings", "Bachchon se aapka link, aur bachche ke saath likha aapka number", "Aapke feedback messages", "Sadhu ji aur Sadhvi ji (AI) ki yaad rakhi baatein", "Aapke notifications aur reminders", "Aapne app ke kaun se hisse khole, iska record"], "Yeh turant hota hai aur wapas nahi aa sakta. Jis phone se account delete karenge, usse downloads aur na bheja hua feedback bhi hat jaate hain. Doosre phone par browser ka data clear karein."] },
      { id: "kept", heading: "Kya rehta hai", body: [["Shivir ke liye kiya aapka kaam, jaise save ki hui attendance ya banaya hua quiz. Usse aapka naam hat jaata hai.", "Activity log ki entries, aapke naam ke bina, record hone se 365 din tak.", "Faults aur refuse hui requests ke records, aapke account ke bina, 30 din tak, aur roz ki ginti jisme kisi ka naam nahi hota.", "Bachche ka record. Woh Shivir ka hai, isliye use sudhaarne ya delete karne ke liye organizer se kahein.", "Backup ki copy, jab tak woh backup badla na jaaye.", "Results ki woh files jo quiz team pehle hi download kar chuki hai."], "Aakhri super admin apna account delete nahi kar sakte. Pehle server sambhalne wale vyakti ko ek aur super admin jodna hoga."] },
      { id: "contact", heading: "Contact", body: ["Madad chahiye to yahan likhein."] },
    ],
  },
};
