import type { Locale } from "./messages";

// The questions everyone sees. Staff questions are in items.staff, so the search on every page never shows them to parents.
export const helpTopics = ["start", "profile", "family", "quizzes", "library", "ask", "sadhana", "permissions", "safety", "problems"] as const;
export type HelpTopic = typeof helpTopics[number] | "staff";
export type HelpItem = { q: string; a: string };

// Who each staff question is for, in the order of items.staff. A super admin sees all of them.
export type StaffReader = "shivir_admin" | "quiz_admin" | "library_admin";
const camp: StaffReader[] = ["shivir_admin"];
const quizTeam: StaffReader[] = ["quiz_admin", "shivir_admin"];
const libraryTeam: StaffReader[] = ["library_admin", "shivir_admin"];
export const staffReaders: StaffReader[][] = [
  camp, camp, camp, camp, camp, camp, camp, camp, camp, camp, quizTeam, quizTeam, quizTeam, libraryTeam,
];

export type HelpMessages = {
  search: string; clear: string; all: string; none: string; results: string; topics: Record<HelpTopic, string>; count: string;
  title: string; intro: string; faq: string; privacy: string; terms: string; remove: string; choose: string;
  items: Record<HelpTopic, HelpItem[]>;
  permissions: { heading: string; intro: string; list: { name: string; why: string }[] };
  contact: { heading: string; intro: string; steps: string[] };
};

// Curly quotes mark the exact name of a button or section in the app. The test looks each one up.
export const helpMessages: Record<Locale, HelpMessages> = {
  en: {
    search: "Search the questions", clear: "Show all topics", all: "All topics", none: "No question matches. Try a shorter word.", results: "Questions found: {count}", count: "{count} questions",
    title: "How can we help?", intro: "Pick a topic, or type a word in Hindi, English, or Hinglish.", faq: "Questions", privacy: "Privacy", terms: "Terms", remove: "Delete account", choose: "Help sections",
    topics: {
      start: "Getting started and sign-in", profile: "Profile, looks, and sound", family: "Shivir, family, and children", quizzes: "Quizzes and live quiz", library: "Library and downloads", ask: "Sadhu ji, Sadhvi ji, and voice",
      sadhana: "Sadhana, Samayik, and reminders", permissions: "Notifications and permissions", safety: "Privacy and your account", problems: "Problems and feedback", staff: "For organizers and staff",
    },
    items: {
      start: [
        { q: "How do I make an account?", a: "Tap “Create an account”, choose the picture that fits you, and enter your email or 10-digit WhatsApp number. Type the 6-digit code we send (email or WhatsApp), then fill in your details. You must be 18 or older. There is no password." },
        { q: "How does sign-in work, and how long do I stay signed in?", a: "We send a new 6-digit code to your email or WhatsApp each time. There is no password. You stay signed in for 24 hours on that phone or computer." },
        { q: "How do I change the language?", a: "In your Profile, open “Text and language” and choose Hindi, Hinglish, or English. Before you sign in, use the settings button at the top of the page." },
        { q: "How do I find something quickly?", a: "Use the search at the top. It finds pages, quizzes, books, and help in all three languages." },
      ],
      profile: [
        { q: "How do I change my picture?", a: "Tap your picture in your Profile. Take or choose a photo, or make a “Jain avatar” and tap “Save”. Only you see the photo. Other people see your avatar." },
        { q: "What does “Contact only” mean?", a: "That email or number is only saved in your profile. You can’t sign in with it, and it does not show you a child, until it is verified." },
        { q: "The letters are too small, or the screen moves too much. What can I do?", a: "In your Profile, open “Text and language” and choose “Large” or “Larger”. “Calm motion” is in “Look”." },
        { q: "How do I turn sounds, music, or the voice on or off?", a: "In your Profile, open “Sound and voice”. There you can switch “Sounds” and “Music on opening”, and choose the reading voice and its speed." },
      ],
      family: [
        { q: "How do I see my child?", a: "Give the organizer your mobile number when they register your child, and sign in with that same number. Your child is then under “Family”. If you use email, verify your number there once. No other code is needed." },
        { q: "My child does not appear. What can I do?", a: "Open “Family” and look at your verified number. If it is right, ask the organizer to check the number saved for your child. As soon as both are the same, your child appears by itself." },
        { q: "Can both parents see the child?", a: "One number is saved for each child, so only the account with that number sees the child. A second parent can’t be added with another number yet." },
        { q: "What does the Family page show?", a: "Whether your child is here today, today’s programme, the last 7 days, and a calendar with attendance and Tap. You can read it, but not change it. Your child is never compared with others." },
        { q: "Something is wrong, or this is not my child. What do I do?", a: "If a record is wrong, tell the organizer, who can correct it. If the child is not yours, tap “This is not my child”. The child is hidden at once, and the organizer checks the number." },
        { q: "Can my child have an account?", a: "No, accounts are for people aged 18 or older. Your child can read, practise, and do jaap with you on your phone." },
        { q: "Where do I find the programme and notices?", a: "The day’s “Programme” is on the Shivir page, in Indian time. Notices of your Shivir are behind the bell at the top. Some Shivirs also tell you there when your child is marked absent." },
      ],
      quizzes: [
        { q: "What is the difference between a timed quiz, a live quiz, and practice?", a: "In a “Timed” quiz you play on your own, any time before it closes. In a “Live” quiz everyone gets the same question at the same moment. “Practice” has no timer and no ranking." },
        { q: "How do I join with a code?", a: "Open Quizzes and type the code under “Join with a code”. It has 6 letters and numbers, small or capital. Open quizzes are also in the list, without a code." },
        { q: "What is the lobby?", a: "The place where everyone waits for a live quiz. It opens 15 minutes before the start, and the quiz then starts by itself, so keep the page open. If nobody comes within 30 minutes, the quiz is called off." },
        { q: "Do I have to register, and will I get a reminder?", a: "You can play without registering. If you tap “Register” and notifications are on, your phone reminds you before the start. The person who makes the quiz chooses how long before." },
        { q: "How are points counted?", a: "A right answer gives 100 points, and up to 50 more for being quick. Some quizzes have other rules, such as equal points or minus points. You see the rules before you start." },
        { q: "What happens when I am out of a live quiz?", a: "In some quizzes a wrong answer or a low score puts you out. You can keep watching and answer for practice, but you get no more points. If nobody is right, nobody goes out." },
        { q: "My internet stopped during a quiz. What now?", a: "Open the quiz again and continue. Your saved answers stay, but the clock keeps running. In a live quiz where people go out, one question missed because of a lost connection is forgiven." },
        { q: "Where are my result and the right answers?", a: "Open “My quizzes”. The answers usually appear after the quiz closes, and some quizzes show them earlier. You can then practise the ones you got wrong." },
        { q: "What name do others see?", a: "Your short name from the profile, such as ‘Asha S.’, and your avatar. You do not type a name. To hide your name in “Leaders”, turn off “Show my name” there." },
      ],
      library: [
        { q: "What is in the library?", a: "Books as PDF files, and videos. Everyone who is signed in can open them, after a Shivir manager or library admin has approved them." },
        { q: "How do I search in a book or keep my place?", a: "In the reader, the magnifying glass searches and the ribbon keeps a bookmark. Your page and the books under “Saved” are remembered on that phone." },
        { q: "Can I read without internet?", a: "Yes. Tap the arrow on a book’s cover and wait for “Downloaded”. It is then under “Downloads”. Connect once every 7 days to keep your books open. Signing out removes them. Videos need internet." },
        { q: "A book or video has a mistake. Whom do I tell?", a: "Tell an organizer, or use “Send feedback” in your Profile and choose “Content or translation is wrong”." },
      ],
      ask: [
        { q: "Is a real Sadhu ji or Sadhvi ji answering me?", a: "No. Both are an AI helper, which means a computer program. For vows, pachkhan, or a personal decision, please ask a real Sadhu ji or Sadhvi ji." },
        { q: "How do I change between Sadhu ji and Sadhvi ji?", a: "Tap the three dots in the chat and choose under “Talk to”. If you choose nothing, a Shravak avatar gets Sadhu ji and a Shravika avatar gets Sadhvi ji." },
        { q: "What can I ask, and in which language?", a: "Anything about Jain dharma, in Hindi, English, or Hinglish. The answer comes in the language of your question. Other topics are politely refused." },
        { q: "Are the answers always right?", a: "No, AI can make mistakes. Ask ‘Which book is this from?’ to see a checked reference, if there is one. For health or fasting while ill, ask a doctor." },
        { q: "Can I listen to the answer?", a: "Yes, tap “Read aloud” under it, and tap again to stop. Nothing is read by itself. If the Indian voice is not available, your phone’s own voice reads." },
        { q: "Why does it say it can answer freely again later?", a: "Each person gets a set number of AI answers for a few hours. The chat shows when the count starts again. Until then you still get short explanations of the main topics." },
        { q: "Is my chat saved, and how do I clear what is remembered?", a: "The chat stays only in your browser and goes when you close the tab or sign out. We remember only the topics, how to explain, and the name for your greeting. “Chat options”, the three dots, lets you see and erase all of this." },
      ],
      sadhana: [
        { q: "How does the Samayik timer work?", a: "In “My sadhana” on Home, tap “Begin” on the Samayik card. It counts 48 minutes, even if you leave the page. Follow the way your Guru or elders teach it." },
        { q: "How do I count or learn the Navkar?", a: "In “Navkar jaap” on Home, tap once for each Navkar. 108 make one mala. “Listen to Navkar” recites it and lights up each line." },
        { q: "Can I note my own niyam or tapasya?", a: "Yes, under “Today’s sadhana” and “My tapasya”. Both are saved with your account so they follow you on other devices. Nobody else can see them. Children should fast only with their parents’ permission." },
        { q: "How are the pachkhan times worked out?", a: "From sunrise and sunset at your place. Traditions differ a little, so follow the times your sangh gives." },
        { q: "Can the app remind me every day?", a: "Yes. Choose what and when in “My daily reminders”. Notifications must be on for that phone." },
      ],
      permissions: [
        { q: "Which permissions does the app ask for?", a: "Notifications, location, microphone, and camera or photos. All are optional. If you blocked one by mistake, open “Permissions” in your Profile and tap “How to allow”." },
        { q: "How do I turn notifications on or off?", a: "In your Profile, open “Reminders” and use “Notifications on this device”. On an iPhone, first add the app to the Home Screen and open it from there." },
        { q: "Does the app send my location anywhere?", a: "No. It is used only on your phone, to find sunrise and sunset. You can choose a city instead." },
        { q: "When does the microphone listen?", a: "Only after you tap “Speak your question”, and it stops when you do. Our server turns your words into text and does not keep the recording. If that is not possible, your browser may use its own online service." },
      ],
      safety: [
        { q: "Who can see my details?", a: "Your photo, date of birth, and place are shown only to you. Other players see your avatar, short name, and score. The quiz team, Central managers, and super admins see your full name, times, score, and answers. Central managers and super admins also see part of your email or number." },
        { q: "What is kept about my child, and who sees it?", a: "The child’s name, one parent’s number, attendance, and Tap. Only that Shivir’s managers, Central managers, super admins, and the parent with that number see the child’s record." },
        { q: "How do I delete my account?", a: "Open your Profile and tap “Delete my account” at the very end. Your profile, results, feedback, and what the AI remembers are deleted at once. A child’s record stays with the Shivir, so ask the organizer about that." },
        { q: "Can I get a copy of my details?", a: "Yes. “Download my details” in your Profile gives you a file with your profile and your feedback messages. Ask us if you need anything else." },
        { q: "Are there ads? Do you sell my details?", a: "No ads, and we do not sell anyone’s details." },
        { q: "I lost my phone. What should I do?", a: "Sign in on another device. In your Profile, open “My details” and tap “Sign out others”. A login also ends by itself after 24 hours." },
      ],
      problems: [
        { q: "The sign-in code did not come.", a: "For WhatsApp, check that the number can receive WhatsApp messages. For email, check the inbox and spam folder. After 60 seconds, tap “Resend code”. You can get up to 5 codes in 15 minutes." },
        { q: "It says my code is wrong.", a: "Use the newest code. It works for 5 minutes, and after 5 wrong tries you need a new one." },
        { q: "I can’t hear anything.", a: "Turn up the phone’s volume and turn off silent mode. Then open “Sound and voice” in your Profile and check that “Sounds” is on." },
        { q: "A page does not open.", a: "Check your internet and tap “Try again”. If that does not help, close the app and open it again." },
        { q: "I am on the Shivir team, but I don’t see my tools.", a: "Ask a Central manager or super admin to give you the role. Tell them the email or phone number of your account. Then open the app again." },
        { q: "How do I report a problem or share an idea?", a: "Tap “Send feedback” near the end of your Profile. The super admins read it with your name. Please never write a sign-in code. Messages are deleted after a year at the latest." },
      ],
      staff: [
        { q: "How do I register a child and connect the parent?", a: "Ask the parent for permission first. Enter the child’s name and the parent’s mobile number, read the number out, and tap “Register child”. The parent sees the child after signing in with that number." },
        { q: "A parent has a new number, or a child is marked for checking. What do I do?", a: "Open the child and tap “Change parent’s number”. The old number loses access at once. If a parent said the child is not theirs, check the number and save it again." },
        { q: "How do I mark attendance quickly?", a: "Mark those who are absent, tap “Mark the rest present”, then “Save attendance”. You can correct a saved day later." },
        { q: "Can I download attendance and Tap?", a: "Yes. Open Attendance or Tap, then “Download for Excel”, for up to 31 days. The file has children’s names, so share it only with people who need it, and delete it afterwards." },
        { q: "What does the Dashboard show?", a: "Who is here today, open tasks, and how attendance, Tap, and quizzes are going. “Please check on them” lists children who were absent for 2 days or more. Only that Shivir’s managers, Central managers, and super admins see the names." },
        { q: "How do I send a notice?", a: "Tap the bell, then “Post a notice”. It goes to your Shivir and is shown for 30 days. “Show it later” sets a later time. Only super admins and Central managers can write to everyone." },
        { q: "How do I give someone a role?", a: "They first need an account. Central managers and super admins open “Users and roles”, find the person by name, phone, or email, choose under “Add role”, and tap “Apply”. For a Shivir manager you also choose the Shivir. Only a super admin can appoint a Central manager." },
        { q: "How do I add the day’s programme?", a: "Shivir managers can change it. Open Shivir and tap “Add to programme”. Enter the date, time, and title. “Copy this day” puts the same items on another day." },
        { q: "How do I set up groups, our own Tap entries, absence notices, or a contact?", a: "Open Shivir. Under “Manage Shivirs”, choose your Shivir and open “Groups, Tap, and absence notice”. Everything there is optional. Parents hear about an absence 5 minutes after it is saved." },
        { q: "How do I add a book or video?", a: "Use “Add a PDF or video”: a PDF up to 15 MB, a video up to 60 MB, or a YouTube link. A Shivir manager, library admin, Central manager, or super admin then taps “Approve and publish”. Add only what you may share." },
        { q: "How do I make a quiz?", a: "Quiz admins, Central managers, and super admins can do this. In Quizzes, open “Manage” and tap “New quiz”. Choose timed or live and a ready-made set of rules, which you can change under “Time and rules”. AI can suggest or translate questions, so check each one before you tap “Publish”." },
        { q: "How do I run a live quiz?", a: "The lobby opens by itself 15 minutes before, and the quiz starts by itself. You can also tap “Open lobby”, “Start now”, or “5 minutes later”. If your phone loses the connection, the quiz goes on without you." },
        { q: "Where are the results, and can I export them?", a: "Open “Results” in “Manage”. Use “Download these results”, or “Download results for a period” for up to 92 days, as Excel or CSV. The file has names, times, scores, and answers, so share it with care." },
        { q: "What does the audit trail show?", a: "Only a super admin can open Audit. It lists who did what across the app, which feature or action it was, and when. It never shows passwords, codes, chat, or answers. Entries are kept for 365 days." },
      ],
    },
    permissions: {
      heading: "Permissions, in short", intro: "Everything here is optional. The rest of the app works without it.",
      list: [
        { name: "Notifications", why: "For quizzes, notices, events, and your daily reminders." },
        { name: "Location", why: "For pachkhan times. It stays on your phone." },
        { name: "Microphone", why: "To speak a question instead of typing. It listens only after you tap." },
        { name: "Camera and photos", why: "For a profile photo, if you want one." },
      ],
    },
    contact: {
      heading: "Contact and support", intro: "Did not find your answer?",
      steps: ["About your child, attendance, or an event: ask an organizer of your Shivir.", "About the app: tap ‘Send feedback’ in your Profile.", "About your account or privacy, or if you can’t sign in: use the contact below. Never send anyone your sign-in code."],
    },
  },
  hi: {
    search: "सवाल खोजें", clear: "सभी विषय दिखाएँ", all: "सभी विषय", none: "ऐसा कोई सवाल नहीं मिला। छोटा शब्द लिखकर देखें।", results: "मिले हुए सवाल: {count}", count: "{count} सवाल",
    title: "हम क्या मदद करें?", intro: "कोई विषय चुनें, या हिंदी, अंग्रेज़ी या हिंग्लिश में शब्द लिखें।", faq: "सवाल-जवाब", privacy: "गोपनीयता", terms: "नियम", remove: "खाता मिटाएँ", choose: "सहायता के भाग",
    topics: {
      start: "शुरुआत और लॉगिन", profile: "प्रोफ़ाइल, रूप और आवाज़", family: "शिविर, परिवार और बच्चे", quizzes: "प्रश्नोत्तरी और लाइव", library: "पुस्तकालय और डाउनलोड", ask: "साधु जी, साध्वी जी और आवाज़",
      sadhana: "साधना, सामायिक और रिमाइंडर", permissions: "नोटिफ़िकेशन और अनुमतियाँ", safety: "गोपनीयता और आपका खाता", problems: "दिक्कतें और सुझाव", staff: "आयोजकों और कार्यकर्ताओं के लिए",
    },
    items: {
      start: [
        { q: "खाता कैसे बनाऊँ?", a: "“खाता बनाएँ” दबाएँ, अपने जैसा चित्र चुनें और अपना ईमेल या 10 अंकों का व्हाट्सऐप नंबर लिखें। ईमेल या व्हाट्सऐप पर आया 6 अंकों का कोड डालें और अपनी जानकारी भरें। उम्र 18 साल या उससे ज़्यादा होनी चाहिए। कोई पासवर्ड नहीं है।" },
        { q: "लॉगिन कैसे होता है, और कब तक चलता है?", a: "हर बार ईमेल या व्हाट्सऐप पर 6 अंकों का नया कोड आता है। कोई पासवर्ड नहीं है। उस फ़ोन या कंप्यूटर पर लॉगिन 24 घंटे चलता है।" },
        { q: "भाषा कैसे बदलूँ?", a: "प्रोफ़ाइल में “अक्षर और भाषा” खोलें और हिंदी, हिंग्लिश या अंग्रेज़ी चुनें। लॉगिन से पहले पेज के ऊपर वाला सेटिंग्स बटन दबाएँ।" },
        { q: "कोई चीज़ जल्दी कैसे ढूँढूँ?", a: "ऊपर की खोज में लिखें। इसमें पेज, प्रश्नोत्तरी, पुस्तकें और मदद तीनों भाषाओं में मिलती है।" },
      ],
      profile: [
        { q: "अपनी तस्वीर कैसे बदलूँ?", a: "प्रोफ़ाइल में अपनी तस्वीर दबाएँ। फ़ोटो लें या चुनें, या “जैन अवतार” बनाएँ और “सहेजें” दबाएँ। फ़ोटो केवल आपको दिखती है। दूसरों को आपका अवतार दिखता है।" },
        { q: "“केवल संपर्क” का क्या मतलब है?", a: "वह ईमेल या नंबर केवल प्रोफ़ाइल में लिखा है। सत्यापित होने तक उससे न लॉगिन होता है, न बच्चा दिखता है।" },
        { q: "अक्षर छोटे हैं या स्क्रीन बहुत हिलती है। क्या करूँ?", a: "प्रोफ़ाइल में “अक्षर और भाषा” खोलें और “बड़ा” या “और बड़ा” चुनें। “शांत स्क्रीन” “रूप” में है।" },
        { q: "ध्वनि, संगीत या आवाज़ कैसे चालू या बंद करूँ?", a: "प्रोफ़ाइल में “ध्वनि और आवाज़” खोलें। वहाँ “ध्वनि” और “ऐप खुलने पर संगीत” चालू या बंद करें, और पढ़ने की आवाज़ और गति चुनें।" },
      ],
      family: [
        { q: "मेरा बच्चा कैसे दिखेगा?", a: "पंजीकरण के समय आयोजक को अपना मोबाइल नंबर दें और उसी नंबर से लॉगिन करें। बच्चा “परिवार” में दिखेगा। ईमेल से लॉगिन करते हैं, तो वहाँ एक बार नंबर सत्यापित करें। और कोई कोड नहीं चाहिए।" },
        { q: "मेरा बच्चा नहीं दिख रहा। क्या करूँ?", a: "“परिवार” खोलकर अपना सत्यापित नंबर देखें। नंबर सही हो, तो आयोजक से बच्चे के साथ लिखा नंबर जाँचने को कहें। दोनों नंबर एक होते ही बच्चा अपने आप दिखेगा।" },
        { q: "क्या माता और पिता दोनों बच्चे को देख सकते हैं?", a: "हर बच्चे के साथ एक ही नंबर लिखा जाता है, इसलिए उसी नंबर वाले खाते में बच्चा दिखता है। दूसरे नंबर वाले अभिभावक को अभी नहीं जोड़ा जा सकता।" },
        { q: "परिवार पेज पर क्या दिखता है?", a: "बच्चे की आज की उपस्थिति, आज का कार्यक्रम, पिछले 7 दिन, और कैलेंडर में उपस्थिति और तप। आप इसे देख सकते हैं, बदल नहीं सकते। बच्चे की तुलना दूसरों से कभी नहीं होती।" },
        { q: "रिकॉर्ड में गलती है, या यह मेरा बच्चा नहीं है। क्या करूँ?", a: "गलती हो तो आयोजक को बताएँ, वे ठीक कर देंगे। बच्चा आपका न हो, तो “यह मेरा बच्चा नहीं है” दबाएँ। वह तुरंत छिप जाएगा और आयोजक नंबर जाँचेंगे।" },
        { q: "क्या बच्चे का अपना खाता बन सकता है?", a: "नहीं, खाता 18 साल या उससे बड़े लोगों के लिए है। बच्चा आपके फ़ोन पर आपके साथ पढ़ सकता है, अभ्यास और जाप कर सकता है।" },
        { q: "कार्यक्रम और सूचनाएँ कहाँ मिलेंगी?", a: "दिन का “कार्यक्रम” शिविर पेज पर है, भारतीय समय के अनुसार। शिविर की सूचनाएँ ऊपर घंटी में हैं। कुछ शिविर बच्चे की अनुपस्थिति भी वहीं बताते हैं।" },
      ],
      quizzes: [
        { q: "समय वाली, लाइव और अभ्यास में क्या फ़र्क है?", a: "“समय वाली” प्रश्नोत्तरी आप अकेले, बंद होने से पहले कभी भी खेलते हैं। “लाइव” में सबको एक ही समय पर एक ही प्रश्न मिलता है। “अभ्यास” में न समय की सीमा है, न रैंक।" },
        { q: "कोड से कैसे जुड़ूँ?", a: "प्रश्नोत्तरी पेज पर “कोड से जुड़ें” में कोड लिखें। इसमें अंग्रेज़ी के 6 अक्षर और अंक होते हैं, छोटे या बड़े। जो प्रश्नोत्तरी सबके लिए है, वह बिना कोड के सूची में दिखती है।" },
        { q: "प्रतीक्षा कक्ष क्या है?", a: "यहाँ सब लोग लाइव प्रश्नोत्तरी शुरू होने का इंतज़ार करते हैं। यह 15 मिनट पहले खुलता है और प्रश्नोत्तरी अपने आप शुरू होती है, इसलिए पेज खुला रखें। 30 मिनट तक कोई न आए, तो प्रश्नोत्तरी रद्द हो जाती है।" },
        { q: "क्या पंजीकरण ज़रूरी है, और क्या याद दिलाया जाएगा?", a: "बिना पंजीकरण के भी खेल सकते हैं। “पंजीकरण करें” दबाएँ और नोटिफ़िकेशन चालू हों, तो फ़ोन शुरू होने से पहले याद दिलाता है। कितनी देर पहले, यह प्रश्नोत्तरी बनाने वाले चुनते हैं।" },
        { q: "अंक कैसे मिलते हैं?", a: "सही उत्तर के 100 अंक, और जल्दी उत्तर देने पर 50 तक और। कुछ प्रश्नोत्तरी में सबको बराबर अंक मिलते हैं या गलत उत्तर पर अंक कटते हैं। नियम शुरू करने से पहले दिखते हैं।" },
        { q: "लाइव प्रश्नोत्तरी में बाहर होने पर क्या होता है?", a: "कुछ प्रश्नोत्तरी में गलत उत्तर या कम अंक पर आप बाहर हो जाते हैं। फिर भी देख सकते हैं और अभ्यास के लिए उत्तर दे सकते हैं, पर अंक नहीं मिलते। किसी का उत्तर सही न हो, तो कोई बाहर नहीं होता।" },
        { q: "प्रश्नोत्तरी के बीच इंटरनेट चला गया। अब क्या करूँ?", a: "प्रश्नोत्तरी फिर खोलें और आगे बढ़ें। सहेजे हुए उत्तर रहते हैं, पर समय चलता रहता है। जिस लाइव प्रश्नोत्तरी में लोग बाहर होते हैं, उसमें इंटरनेट टूटने से छूटा एक प्रश्न माफ़ होता है।" },
        { q: "मेरा परिणाम और सही उत्तर कहाँ हैं?", a: "“मेरी प्रश्नोत्तरी” खोलें। सही उत्तर आम तौर पर प्रश्नोत्तरी बंद होने के बाद दिखते हैं, कुछ में पहले भी। फिर आप गलत हुए प्रश्नों का अभ्यास कर सकते हैं।" },
        { q: "दूसरों को मेरा कौन सा नाम दिखता है?", a: "प्रोफ़ाइल से आपका छोटा नाम, जैसे ‘आशा श.’, और आपका अवतार। नाम लिखना नहीं पड़ता। “रैंकिंग” में नाम छिपाने के लिए वहाँ “मेरा नाम दिखाएँ” बंद करें।" },
      ],
      library: [
        { q: "पुस्तकालय में क्या है?", a: "PDF पुस्तकें और वीडियो। शिविर प्रबंधक या पुस्तकालय व्यवस्थापक की स्वीकृति के बाद लॉगिन करने वाला हर व्यक्ति इन्हें खोल सकता है।" },
        { q: "पुस्तक में कैसे खोजूँ और अपना पन्ना कैसे याद रखूँ?", a: "पढ़ते समय ऊपर का खोज चिह्न खोजता है और रिबन बुकमार्क लगाता है। आपका पन्ना और “सहेजे हुए” की पुस्तकें उसी फ़ोन पर याद रहती हैं।" },
        { q: "क्या बिना इंटरनेट के पढ़ सकते हैं?", a: "हाँ। पुस्तक के आवरण का तीर दबाएँ और “डाउनलोड हो गई” दिखने तक रुकें। पुस्तक “डाउनलोड” में मिलेगी। उसे खुली रखने के लिए 7 दिन में एक बार इंटरनेट से जुड़ें। लॉगआउट पर वह हट जाती है। वीडियो के लिए इंटरनेट चाहिए।" },
        { q: "किसी पुस्तक या वीडियो में गलती है। किसे बताऊँ?", a: "आयोजक को बताएँ, या प्रोफ़ाइल में “सुझाव या समस्या बताएँ” खोलकर “सामग्री या अनुवाद गलत है” चुनें।" },
      ],
      ask: [
        { q: "क्या सच में साधु जी या साध्वी जी उत्तर देते हैं?", a: "नहीं। दोनों एक AI सहायक हैं, यानी कंप्यूटर प्रोग्राम। नियम, पच्चक्खाण या निजी फ़ैसले के लिए असली साधु जी या साध्वी जी से पूछें।" },
        { q: "साधु जी और साध्वी जी को कैसे बदलूँ?", a: "चैट के तीन बिंदु दबाएँ और “किनसे पूछें” में चुनें। कुछ न चुनें, तो श्रावक अवतार पर साधु जी और श्राविका अवतार पर साध्वी जी उत्तर देते हैं।" },
        { q: "मैं क्या और किस भाषा में पूछ सकता या सकती हूँ?", a: "जैन धर्म की कोई भी बात, हिंदी, अंग्रेज़ी या हिंग्लिश में। जिस भाषा में पूछेंगे, उसी में उत्तर मिलेगा। दूसरे विषयों पर विनम्रता से मना किया जाता है।" },
        { q: "क्या उत्तर हमेशा सही होते हैं?", a: "नहीं, AI से भूल हो सकती है। ‘यह किस पुस्तक में है?’ पूछने पर जाँचा हुआ संदर्भ दिखता है, अगर वह हो। सेहत या बीमारी में उपवास के लिए डॉक्टर से पूछें।" },
        { q: "क्या उत्तर सुन सकते हैं?", a: "हाँ, उत्तर के नीचे “पढ़कर सुनाएँ” दबाएँ। रोकने के लिए फिर दबाएँ। अपने आप कुछ नहीं बोला जाता। भारतीय आवाज़ न मिले, तो फ़ोन की अपनी आवाज़ पढ़ती है।" },
        { q: "‘थोड़ी देर बाद खुलकर बात करेंगे’ क्यों दिखता है?", a: "हर व्यक्ति को कुछ घंटों के लिए गिने हुए AI उत्तर मिलते हैं। गिनती फिर कब शुरू होगी, यह चैट में दिखता है। तब तक मुख्य विषयों की छोटी जानकारी मिलती रहती है।" },
        { q: "क्या बातचीत सहेजी जाती है, और याद रखी बातें कैसे मिटाऊँ?", a: "बातचीत केवल आपके ब्राउज़र में रहती है और टैब बंद करने या लॉगआउट पर हट जाती है। हम केवल विषय, समझाने का ढंग और अभिवादन का नाम याद रखते हैं। तीन बिंदुओं वाले “बातचीत के विकल्प” में सब देख और मिटा सकते हैं।" },
      ],
      sadhana: [
        { q: "सामायिक का टाइमर कैसे चलता है?", a: "होम पर “मेरी साधना” में सामायिक के कार्ड पर “शुरू करें” दबाएँ। 48 मिनट गिने जाएँगे, पेज छोड़ने पर भी। विधि वैसे ही करें जैसे आपके गुरु या बड़े सिखाते हैं।" },
        { q: "नवकार कैसे गिनूँ या सीखूँ?", a: "होम पर “नवकार जाप” में हर नवकार पर एक बार दबाएँ। 108 पर एक माला होती है। “नवकार सुनें” से पाठ सुनाई देता है और बोली जा रही पंक्ति चमकती है।" },
        { q: "क्या अपना नियम या तप लिख सकते हैं?", a: "हाँ, “आज की साधना” और “मेरी तपस्या” में। दोनों आपके खाते में सहेजे जाते हैं, ताकि दूसरे डिवाइस पर भी रहें। इन्हें कोई और नहीं देख सकता। बच्चे माता-पिता की अनुमति से ही उपवास करें।" },
        { q: "पच्चक्खाण का समय कैसे निकलता है?", a: "आपकी जगह के सूर्योदय और सूर्यास्त से। परंपराओं में थोड़ा अंतर होता है, इसलिए अपने संघ के समय को मानें।" },
        { q: "क्या ऐप रोज़ याद दिला सकता है?", a: "हाँ। “मेरे रोज़ के रिमाइंडर” में चुनें कि क्या और कब याद दिलाना है। उस फ़ोन पर नोटिफ़िकेशन चालू होने चाहिए।" },
      ],
      permissions: [
        { q: "ऐप कौन सी अनुमतियाँ माँगता है?", a: "नोटिफ़िकेशन, जगह, माइक्रोफ़ोन, और कैमरा या फ़ोटो। देना या न देना आपकी इच्छा है। गलती से कोई बंद हो गई हो, तो प्रोफ़ाइल में “अनुमतियाँ” खोलें और “अनुमति कैसे दें” दबाएँ।" },
        { q: "नोटिफ़िकेशन चालू या बंद कैसे करूँ?", a: "प्रोफ़ाइल में “रिमाइंडर” खोलें, फिर “इस डिवाइस के नोटिफ़िकेशन” से। iPhone में पहले ऐप को होम स्क्रीन पर जोड़ें और वहीं से खोलें।" },
        { q: "क्या ऐप मेरी जगह कहीं भेजता है?", a: "नहीं। जगह केवल आपके फ़ोन पर सूर्योदय और सूर्यास्त निकालने के काम आती है। चाहें तो उसकी जगह शहर चुनें।" },
        { q: "माइक्रोफ़ोन कब सुनता है?", a: "केवल “बोलकर पूछें” दबाने के बाद, और आपके रुकते ही बंद हो जाता है। हमारा सर्वर आपकी बात को लिखता है और रिकॉर्डिंग नहीं रखता। ऐसा न हो पाए, तो आपका ब्राउज़र अपनी ऑनलाइन सेवा का उपयोग कर सकता है।" },
      ],
      safety: [
        { q: "मेरी जानकारी कौन देख सकता है?", a: "फ़ोटो, जन्मतिथि और जगह केवल आपको दिखती है। दूसरे खिलाड़ियों को आपका अवतार, छोटा नाम और अंक दिखते हैं। प्रश्नोत्तरी की टीम, केंद्रीय प्रबंधक और मुख्य व्यवस्थापक को आपका पूरा नाम, समय, अंक और उत्तर दिखते हैं। केंद्रीय प्रबंधक और मुख्य व्यवस्थापक को आपके ईमेल या नंबर का कुछ हिस्सा भी दिखता है।" },
        { q: "मेरे बच्चे का क्या रखा जाता है और कौन देखता है?", a: "बच्चे का नाम, एक अभिभावक का नंबर, उपस्थिति और तप। बच्चे का रिकॉर्ड केवल उस शिविर के प्रबंधक, केंद्रीय प्रबंधक, मुख्य व्यवस्थापक और उस नंबर वाले अभिभावक देखते हैं।" },
        { q: "अपना खाता कैसे मिटाऊँ?", a: "प्रोफ़ाइल में सबसे नीचे “मेरा खाता मिटाएँ” दबाएँ। आपकी प्रोफ़ाइल, परिणाम, भेजे हुए सुझाव और AI की याद रखी बातें तुरंत मिट जाती हैं। बच्चे का रिकॉर्ड शिविर के पास रहता है, उसके लिए आयोजक से कहें।" },
        { q: "क्या अपनी जानकारी की कॉपी मिल सकती है?", a: "हाँ। प्रोफ़ाइल में “मेरी जानकारी डाउनलोड करें” से एक फ़ाइल मिलती है, जिसमें आपकी प्रोफ़ाइल और आपके भेजे सुझाव होते हैं। कुछ और चाहिए तो हमसे माँगें।" },
        { q: "क्या विज्ञापन हैं? क्या मेरी जानकारी बेची जाती है?", a: "न विज्ञापन हैं, न हम किसी की जानकारी बेचते हैं।" },
        { q: "मेरा फ़ोन खो गया। क्या करूँ?", a: "किसी दूसरे डिवाइस पर लॉगिन करें। प्रोफ़ाइल में “मेरी जानकारी” खोलें और “बाकी से लॉगआउट करें” दबाएँ। वैसे भी हर लॉगिन 24 घंटे में अपने आप बंद हो जाता है।" },
      ],
      problems: [
        { q: "लॉगिन का कोड नहीं आया।", a: "व्हाट्सऐप के लिए जाँचें कि नंबर पर व्हाट्सऐप संदेश आ सकते हैं। ईमेल के लिए इनबॉक्स और स्पैम देखें। 60 सेकंड बाद “कोड फिर भेजें” दबाएँ। 15 मिनट में 5 कोड तक मिलते हैं।" },
        { q: "कोड गलत बता रहा है।", a: "सबसे नया कोड डालें। वह 5 मिनट चलता है। 5 बार गलत होने पर नया कोड लेना पड़ता है।" },
        { q: "कोई आवाज़ नहीं आ रही।", a: "फ़ोन की आवाज़ बढ़ाएँ और साइलेंट मोड हटाएँ। फिर प्रोफ़ाइल में “ध्वनि और आवाज़” खोलकर देखें कि “ध्वनि” चालू है।" },
        { q: "कोई पेज नहीं खुल रहा।", a: "इंटरनेट देखें और “फिर कोशिश करें” दबाएँ। फिर भी न खुले, तो ऐप बंद करके दोबारा खोलें।" },
        { q: "मैं शिविर की टीम में हूँ, पर मेरे काम के बटन नहीं दिखते।", a: "किसी केंद्रीय प्रबंधक या मुख्य व्यवस्थापक से ज़िम्मेदारी देने को कहें। उन्हें अपने खाते का ईमेल या फ़ोन नंबर बताएँ। फिर ऐप दोबारा खोलें।" },
        { q: "कोई समस्या या सुझाव कैसे बताऊँ?", a: "प्रोफ़ाइल में नीचे “सुझाव या समस्या बताएँ” दबाएँ। मुख्य व्यवस्थापक इसे आपके नाम के साथ पढ़ते हैं। लॉगिन कोड कभी न लिखें। संदेश ज़्यादा से ज़्यादा एक साल रहता है।" },
      ],
      staff: [
        { q: "बच्चे का पंजीकरण करके अभिभावक को कैसे जोड़ूँ?", a: "पहले अभिभावक से अनुमति लें। बच्चे का नाम और अभिभावक का मोबाइल नंबर लिखें, नंबर पढ़कर सुनाएँ और “पंजीकरण करें” दबाएँ। उस नंबर से लॉगिन करने पर अभिभावक को बच्चा दिखेगा।" },
        { q: "अभिभावक का नंबर बदल गया, या बच्चे पर जाँचने का निशान है। क्या करूँ?", a: "बच्चे को खोलें और “अभिभावक का नंबर बदलें” दबाएँ। पुराने नंबर पर बच्चा तुरंत दिखना बंद हो जाता है। किसी ने कहा हो कि बच्चा उनका नहीं है, तो नंबर जाँचकर फिर सहेजें।" },
        { q: "उपस्थिति जल्दी कैसे भरूँ?", a: "जो नहीं आए, उन्हें अनुपस्थित करें। फिर “बाकी सबको उपस्थित करें” और “उपस्थिति सहेजें” दबाएँ। सहेजे हुए दिन को बाद में ठीक कर सकते हैं।" },
        { q: "क्या उपस्थिति और तप डाउनलोड कर सकते हैं?", a: "हाँ। उपस्थिति या तप खोलें, फिर “Excel के लिए डाउनलोड करें” दबाएँ, 31 दिन तक के लिए। फ़ाइल में बच्चों के नाम हैं, इसलिए केवल ज़रूरी लोगों को दें और बाद में मिटा दें।" },
        { q: "डैशबोर्ड में क्या दिखता है?", a: "आज कौन आया, कौन से काम बाकी हैं, और उपस्थिति, तप और प्रश्नोत्तरी कैसी चल रही हैं। “कृपया इनका हाल पूछें” में 2 या ज़्यादा दिन से अनुपस्थित बच्चे हैं। उनके नाम केवल उस शिविर के प्रबंधक, केंद्रीय प्रबंधक और मुख्य व्यवस्थापक देखते हैं।" },
        { q: "सूचना कैसे भेजूँ?", a: "ऊपर घंटी दबाएँ, फिर “सूचना भेजें”। यह आपके शिविर को जाती है और 30 दिन दिखती है। “बाद में दिखाएँ” से आगे का समय चुनें। सबको सूचना केवल मुख्य व्यवस्थापक और केंद्रीय प्रबंधक भेज सकते हैं।" },
        { q: "किसी को ज़िम्मेदारी कैसे दूँ?", a: "पहले उनका खाता होना चाहिए। केंद्रीय प्रबंधक और मुख्य व्यवस्थापक “लोग और ज़िम्मेदारियाँ” खोलें, नाम, फ़ोन या ईमेल से व्यक्ति को खोजें, “ज़िम्मेदारी जोड़ें” में चुनें और “लागू करें” दबाएँ। शिविर प्रबंधक के लिए शिविर भी चुनें। केंद्रीय प्रबंधक केवल मुख्य व्यवस्थापक बनाते हैं।" },
        { q: "दिन का कार्यक्रम कैसे जोड़ूँ?", a: "शिविर प्रबंधक इसे बदल सकते हैं। शिविर खोलें और “कार्यक्रम जोड़ें” दबाएँ। तारीख, समय और नाम लिखें। “यह दिन कॉपी करें” से वही कार्यक्रम दूसरे दिन में जुड़ते हैं।" },
        { q: "समूह, अपने तप, अनुपस्थिति की सूचना या संपर्क कैसे जोड़ूँ?", a: "“शिविर” पेज पर “शिविर प्रबंधन” में अपना शिविर चुनें और “समूह, तप और अनुपस्थिति की सूचना” खोलें। वहाँ सब कुछ वैकल्पिक है। अनुपस्थिति सहेजने के 5 मिनट बाद माता-पिता को पता चलता है।" },
        { q: "पुस्तक या वीडियो कैसे जोड़ूँ?", a: "“PDF या वीडियो जोड़ें” दबाएँ: PDF 15 MB तक, वीडियो 60 MB तक, या YouTube लिंक। फिर शिविर प्रबंधक, पुस्तकालय व्यवस्थापक, केंद्रीय प्रबंधक या मुख्य व्यवस्थापक “स्वीकारें और प्रकाशित करें” दबाते हैं। वही जोड़ें जिसे बाँटने की अनुमति हो।" },
        { q: "प्रश्नोत्तरी कैसे बनाऊँ?", a: "यह प्रश्नोत्तरी व्यवस्थापक, केंद्रीय प्रबंधक और मुख्य व्यवस्थापक कर सकते हैं। प्रश्नोत्तरी में “प्रबंधन” खोलें और “नई प्रश्नोत्तरी” दबाएँ। समय वाली या लाइव और तैयार नियम चुनें, जिन्हें “समय और नियम” में बदल सकते हैं। AI प्रश्न सुझा या अनुवाद कर सकता है। “प्रकाशित करें” से पहले हर प्रश्न जाँचें।" },
        { q: "लाइव प्रश्नोत्तरी कैसे चलाऊँ?", a: "प्रतीक्षा कक्ष 15 मिनट पहले अपने आप खुलता है और प्रश्नोत्तरी अपने आप शुरू होती है। चाहें तो “प्रतीक्षा कक्ष खोलें”, “अभी शुरू करें” या “5 मिनट बाद” दबाएँ। आपका इंटरनेट टूटे, तो भी वह चलती रहती है।" },
        { q: "परिणाम कहाँ हैं, और क्या उन्हें डाउनलोड कर सकते हैं?", a: "“प्रबंधन” में “परिणाम” खोलें। “यह परिणाम डाउनलोड करें”, या 92 दिन तक के लिए “कई दिनों के परिणाम डाउनलोड करें” चुनें, Excel या CSV में। फ़ाइल में नाम, समय, अंक और उत्तर हैं, इसलिए सोच-समझकर ही दें।" },
        { q: "ऑडिट ट्रेल में क्या दिखता है?", a: "केवल मुख्य व्यवस्थापक ऑडिट खोल सकते हैं। इसमें ऐप भर में किसने क्या किया, कौन-सी सुविधा या काम, और कब, यह सब दिखता है। पासवर्ड, कोड, चैट या उत्तर नहीं। यह 365 दिन रखा जाता है।" },
      ],
    },
    permissions: {
      heading: "अनुमतियाँ, थोड़े में", intro: "इनमें से कुछ भी ज़रूरी नहीं है। बाकी ऐप इनके बिना भी चलता है।",
      list: [
        { name: "नोटिफ़िकेशन", why: "प्रश्नोत्तरी, सूचना, कार्यक्रम और रोज़ के रिमाइंडर के लिए।" },
        { name: "जगह", why: "पच्चक्खाण के समय के लिए। यह आपके फ़ोन में ही रहती है।" },
        { name: "माइक्रोफ़ोन", why: "लिखने की जगह बोलकर पूछने के लिए। दबाने के बाद ही सुनता है।" },
        { name: "कैमरा और फ़ोटो", why: "प्रोफ़ाइल फ़ोटो के लिए, अगर आप लगाना चाहें।" },
      ],
    },
    contact: {
      heading: "संपर्क और मदद", intro: "उत्तर नहीं मिला?",
      steps: ["बच्चे, उपस्थिति या कार्यक्रम के बारे में: अपने शिविर के आयोजक से पूछें।", "ऐप के बारे में: प्रोफ़ाइल में ‘सुझाव या समस्या बताएँ’ दबाएँ।", "खाते या गोपनीयता के बारे में, या लॉगिन न हो: नीचे दिए संपर्क पर लिखें। लॉगिन का कोड कभी किसी को न भेजें।"],
    },
  },
  hinglish: {
    search: "Sawaal khojein", clear: "Sabhi topics dikhayein", all: "Sabhi topics", none: "Aisa koi sawaal nahi mila. Chhota shabd likhkar dekhein.", results: "Mile hue sawaal: {count}", count: "{count} sawaal",
    title: "Hum kya madad karein?", intro: "Koi topic chunein, ya Hindi, English ya Hinglish mein shabd likhein.", faq: "Sawaal-jawaab", privacy: "Privacy", terms: "Niyam", remove: "Account delete karein", choose: "Help ke bhaag",
    topics: {
      start: "Shuruaat aur sign-in", profile: "Profile, look aur sound", family: "Shivir, family aur bachche", quizzes: "Quizzes aur live quiz", library: "Library aur downloads", ask: "Sadhu ji, Sadhvi ji aur awaaz",
      sadhana: "Sadhana, Samayik aur reminders", permissions: "Notifications aur permissions", safety: "Privacy aur aapka account", problems: "Dikkatein aur feedback", staff: "Organizers aur staff ke liye",
    },
    items: {
      start: [
        { q: "Account kaise banaun?", a: "“Account banayein” dabayein, apne jaisa chitra chunein aur apna email ya 10-digit WhatsApp number likhein. Email ya WhatsApp par aaya 6-digit code daalein aur apni details bharein. Umar 18 saal ya usse zyada honi chahiye. Koi password nahi hai." },
        { q: "Sign-in kaise hota hai, aur kab tak chalta hai?", a: "Har baar email ya WhatsApp par naya 6-digit code aata hai. Koi password nahi hai. Us phone ya computer par sign-in 24 ghante chalta hai." },
        { q: "Bhasha kaise badlun?", a: "Profile mein “Text aur bhasha” kholein aur Hindi, Hinglish ya English chunein. Sign-in se pehle page ke upar wala settings button dabayein." },
        { q: "Koi cheez jaldi kaise dhoondhun?", a: "Upar ki search mein likhein. Isme pages, quizzes, books aur help teeno bhashaon mein milte hain." },
      ],
      profile: [
        { q: "Apni tasveer kaise badlun?", a: "Profile mein apni tasveer dabayein. Photo lein ya chunein, ya “Jain avatar” banayein aur “Save karein” dabayein. Photo sirf aapko dikhti hai. Doosron ko aapka avatar dikhta hai." },
        { q: "“Sirf contact” ka kya matlab hai?", a: "Woh email ya number sirf profile mein likha hai. Verify hone tak usse na sign-in hota hai, na bachcha dikhta hai." },
        { q: "Akshar chhote hain ya screen bahut hilti hai. Kya karun?", a: "Profile mein “Text aur bhasha” kholein aur “Bada” ya “Aur bada” chunein. “Shaant screen” “Look” mein hai." },
        { q: "Sound, music ya awaaz kaise on ya off karun?", a: "Profile mein “Sound aur awaaz” kholein. Wahan “Sounds” aur “App khulne par music” on ya off karein, aur padhne ki awaaz aur speed chunein." },
      ],
      family: [
        { q: "Mera bachcha kaise dikhega?", a: "Registration ke samay organizer ko apna mobile number dein aur usi number se sign in karein. Bachcha “Family” mein dikhega. Email se sign in karte hain, to wahan ek baar number verify karein. Aur koi code nahi chahiye." },
        { q: "Mera bachcha nahi dikh raha. Kya karun?", a: "“Family” kholkar apna verified number dekhein. Number sahi ho, to organizer se bachche ke saath likha number check karne ko kahein. Dono number ek hote hi bachcha apne aap dikhega." },
        { q: "Kya mata aur pita dono bachche ko dekh sakte hain?", a: "Har bachche ke saath ek hi number likha jaata hai, isliye usi number wale account mein bachcha dikhta hai. Doosre number wale parent ko abhi nahi joda ja sakta." },
        { q: "Family page par kya dikhta hai?", a: "Bachche ki aaj ki attendance, aaj ka programme, pichhle 7 din, aur calendar mein attendance aur Tap. Aap ise dekh sakte hain, badal nahi sakte. Bachche ki tulna doosron se kabhi nahi hoti." },
        { q: "Record mein galti hai, ya yeh mera bachcha nahi hai. Kya karun?", a: "Galti ho to organizer ko batayein, woh theek kar denge. Bachcha aapka na ho, to “Yeh mera bachcha nahi hai” dabayein. Woh turant chhup jaayega aur organizer number check karenge." },
        { q: "Kya bachche ka apna account ban sakta hai?", a: "Nahi, account 18 saal ya usse bade logon ke liye hai. Bachcha aapke phone par aapke saath padh sakta hai, practice aur jaap kar sakta hai." },
        { q: "Programme aur notices kahan milenge?", a: "Din ka “Programme” Shivir page par hai, Indian time ke hisaab se. Shivir ke notices upar bell mein hain. Kuch Shivir bachche ke absent hone ki khabar bhi wahin dete hain." },
      ],
      quizzes: [
        { q: "Timed quiz, live quiz aur practice mein kya fark hai?", a: "“Timed” quiz aap akele, band hone se pehle kabhi bhi khelte hain. “Live” mein sabko ek hi samay par ek hi sawaal milta hai. “Practice” mein na timer hai, na ranking." },
        { q: "Code se kaise judun?", a: "Quizzes page par “Code se judein” mein code likhein. Isme 6 letters aur numbers hote hain, chhote ya bade. Jo quiz sabke liye hai, woh bina code ke list mein dikhta hai." },
        { q: "Lobby kya hai?", a: "Yahan sab log live quiz shuru hone ka intezaar karte hain. Yeh 15 minute pehle khulti hai aur quiz apne aap shuru hota hai, isliye page khula rakhein. 30 minute tak koi na aaye, to quiz cancel ho jaata hai." },
        { q: "Kya register karna zaroori hai, aur kya reminder milega?", a: "Bina register kiye bhi khel sakte hain. “Register karein” dabayein aur notifications on hon, to phone shuru hone se pehle yaad dilata hai. Kitni der pehle, yeh quiz banane wale chunte hain." },
        { q: "Points kaise milte hain?", a: "Sahi answer ke 100 points, aur jaldi answer dene par 50 tak aur. Kuch quizzes mein sabko barabar points milte hain ya galat answer par points katte hain. Rules shuru karne se pehle dikhte hain." },
        { q: "Live quiz mein bahar hone par kya hota hai?", a: "Kuch quizzes mein galat answer ya kam score par aap bahar ho jaate hain. Phir bhi dekh sakte hain aur practice ke liye answer de sakte hain, par points nahi milte. Kisi ka answer sahi na ho, to koi bahar nahi hota." },
        { q: "Quiz ke beech internet chala gaya. Ab kya karun?", a: "Quiz phir kholein aur aage badhein. Save hue answers rehte hain, par time chalta rehta hai. Jis live quiz mein log bahar hote hain, usme internet tootne se chhoota ek sawaal maaf hota hai." },
        { q: "Mera result aur sahi answers kahan hain?", a: "“Mere quizzes” kholein. Sahi answers aam taur par quiz band hone ke baad dikhte hain, kuch mein pehle bhi. Phir aap galat hue sawaalon ki practice kar sakte hain." },
        { q: "Doosron ko mera kaunsa naam dikhta hai?", a: "Profile se aapka chhota naam, jaise ‘Asha S.’, aur aapka avatar. Naam likhna nahi padta. “Leaders” mein naam chhupane ke liye wahan “Mera naam dikhayein” off karein." },
      ],
      library: [
        { q: "Library mein kya hai?", a: "PDF books aur videos. Shivir manager ya library admin ke approve karne ke baad sign-in karne wala har vyakti inhe khol sakta hai." },
        { q: "Book mein kaise khojun aur apna page kaise yaad rakhun?", a: "Padhte samay upar ka search icon khojta hai aur ribbon bookmark lagata hai. Aapka page aur “Saved” ki books usi phone par yaad rehti hain." },
        { q: "Kya bina internet ke padh sakte hain?", a: "Haan. Book ke cover ka arrow dabayein aur “Download ho gayi” dikhne tak rukein. Book “Downloads” mein milegi. Use khuli rakhne ke liye 7 din mein ek baar internet se judein. Sign out par woh hat jaati hai. Videos ke liye internet chahiye." },
        { q: "Kisi book ya video mein galti hai. Kise bataun?", a: "Organizer ko batayein, ya Profile mein “Sujhav ya samasya batayein” kholkar “Content ya translation galat hai” chunein." },
      ],
      ask: [
        { q: "Kya sach mein Sadhu ji ya Sadhvi ji jawaab dete hain?", a: "Nahi. Dono ek AI helper hain, yaani computer program. Niyam, pachkhan ya niji faisle ke liye asli Sadhu ji ya Sadhvi ji se poochein." },
        { q: "Sadhu ji aur Sadhvi ji ko kaise badlun?", a: "Chat ke teen dots dabayein aur “Kinse poochein” mein chunein. Kuch na chunein, to Shravak avatar par Sadhu ji aur Shravika avatar par Sadhvi ji jawaab dete hain." },
        { q: "Main kya aur kis bhasha mein pooch sakta ya sakti hoon?", a: "Jain dharm ki koi bhi baat, Hindi, English ya Hinglish mein. Jis bhasha mein poochenge, usi mein answer milega. Doosre topics par politely mana kiya jaata hai." },
        { q: "Kya answers hamesha sahi hote hain?", a: "Nahi, AI se galti ho sakti hai. ‘Yeh kis kitab mein hai?’ poochne par jaancha hua reference dikhta hai, agar woh ho. Sehat ya bimaari mein upvas ke liye doctor se poochein." },
        { q: "Kya answer sun sakte hain?", a: "Haan, answer ke neeche “Padhkar sunayein” dabayein. Rokne ke liye phir dabayein. Apne aap kuch nahi bola jaata. Indian awaaz na mile, to phone ki apni awaaz padhti hai." },
        { q: "AI answers khatam kyun ho jaate hain?", a: "Har vyakti ko kuch ghanton ke liye gine hue AI answers milte hain. Ginti phir kab shuru hogi, yeh chat mein dikhta hai. Tab tak main topics ki chhoti jaankari milti rehti hai." },
        { q: "Kya chat save hoti hai, aur yaad rakhi baatein kaise mitaun?", a: "Chat sirf aapke browser mein rehti hai aur tab band karne ya sign out par hat jaati hai. Hum sirf topics, samjhane ka tareeka aur greeting ka naam yaad rakhte hain. Teen dots wale “Chat ke options” mein sab dekh aur mita sakte hain." },
      ],
      sadhana: [
        { q: "Samayik ka timer kaise chalta hai?", a: "Home par “Meri sadhana” mein Samayik ke card par “Shuru karein” dabayein. 48 minute gine jaayenge, page chhodne par bhi. Vidhi waise hi karein jaise aapke Guru ya bade sikhate hain." },
        { q: "Navkar kaise ginun ya seekhun?", a: "Home par “Navkar jaap” mein har Navkar par ek baar tap karein. 108 par ek mala hoti hai. “Navkar sunein” se paath sunai deta hai aur boli ja rahi line chamakti hai." },
        { q: "Kya apna niyam ya tap likh sakte hain?", a: "Haan, “Aaj ki sadhana” aur “Meri tapasya” mein. Dono aapke account mein save hote hain, taaki doosre device par bhi rahein. Inhe koi aur nahi dekh sakta. Bachche mata-pita ki anumati se hi upvas karein." },
        { q: "Pachkhan ka samay kaise nikalta hai?", a: "Aapki jagah ke sunrise aur sunset se. Paramparaon mein thoda antar hota hai, isliye apne sangh ke samay ko maanein." },
        { q: "Kya app roz yaad dila sakta hai?", a: "Haan. “Mere roz ke reminders” mein chunein ki kya aur kab yaad dilana hai. Us phone par notifications on hone chahiye." },
      ],
      permissions: [
        { q: "App kaunsi permissions maangta hai?", a: "Notifications, location, microphone, aur camera ya photos. Dena ya na dena aapki ichchha hai. Galti se koi block ho gayi ho, to Profile mein “Permissions” kholein aur “Allow kaise karein” dabayein." },
        { q: "Notifications on ya off kaise karun?", a: "Profile mein “Reminders” kholein, phir “Is device ke notifications” se. iPhone mein pehle app ko Home Screen par jodein aur wahin se kholein." },
        { q: "Kya app meri location kahin bhejta hai?", a: "Nahi. Location sirf aapke phone par sunrise aur sunset nikalne ke kaam aati hai. Chahein to uski jagah city chunein." },
        { q: "Microphone kab sunta hai?", a: "Sirf “Bolkar poochein” dabane ke baad, aur aapke rukte hi band ho jaata hai. Hamara server aapki baat ko text mein likhta hai aur recording nahi rakhta. Aisa na ho paye, to aapka browser apni online service use kar sakta hai." },
      ],
      safety: [
        { q: "Meri details kaun dekh sakta hai?", a: "Photo, date of birth aur jagah sirf aapko dikhti hai. Doosre players ko aapka avatar, chhota naam aur score dikhta hai. Quiz team, Central managers aur super admins ko aapka poora naam, time, score aur answers dikhte hain. Central managers aur super admins ko aapke email ya number ka kuch hissa bhi dikhta hai." },
        { q: "Mere bachche ka kya rakha jaata hai aur kaun dekhta hai?", a: "Bachche ka naam, ek parent ka number, attendance aur Tap. Bachche ka record sirf us Shivir ke managers, Central managers, super admins aur us number wale parent dekhte hain." },
        { q: "Apna account kaise delete karun?", a: "Profile mein sabse neeche “Mera account delete karein” dabayein. Aapki profile, results, feedback aur AI ki yaad rakhi baatein turant delete ho jaati hain. Bachche ka record Shivir ke paas rehta hai, uske liye organizer se kahein." },
        { q: "Kya apni details ki copy mil sakti hai?", a: "Haan. Profile mein “Meri details download karein” se ek file milti hai, jisme aapki profile aur aapke feedback messages hote hain. Kuch aur chahiye to humse maangein." },
        { q: "Kya ads hain? Kya meri details bechi jaati hain?", a: "Na ads hain, na hum kisi ki details bechte hain." },
        { q: "Mera phone kho gaya. Kya karun?", a: "Kisi doosre device par sign-in karein. Profile mein “Meri details” kholein aur “Baaki se sign out karein” dabayein. Waise bhi har login 24 ghante mein apne aap band ho jaata hai." },
      ],
      problems: [
        { q: "Sign-in ka code nahi aaya.", a: "WhatsApp ke liye check karein ki number par WhatsApp messages aa sakein. Email ke liye inbox aur spam dekhein. 60 second baad “Code dobara bhejein” dabayein. 15 minute mein 5 codes tak milte hain." },
        { q: "Code galat bata raha hai.", a: "Sabse naya code daalein. Woh 5 minute chalta hai. 5 baar galat hone par naya code lena padta hai." },
        { q: "Koi awaaz nahi aa rahi.", a: "Phone ka volume badhayein aur silent mode hatayein. Phir Profile mein “Sound aur awaaz” kholkar dekhein ki “Sounds” on hai." },
        { q: "Koi page nahi khul raha.", a: "Internet dekhein aur “Phir koshish karein” dabayein. Phir bhi na khule, to app band karke dobara kholein." },
        { q: "Main Shivir ki team mein hoon, par mere tools nahi dikhte.", a: "Kisi Central manager ya super admin se role dene ko kahein. Unhe apne account ka email ya phone number batayein. Phir app dobara kholein." },
        { q: "Koi samasya ya sujhav kaise bataun?", a: "Profile mein neeche “Sujhav ya samasya batayein” dabayein. Super admins ise aapke naam ke saath padhte hain. Sign-in code kabhi na likhein. Message zyada se zyada ek saal rehta hai." },
      ],
      staff: [
        { q: "Bachche ko register karke parent ko kaise jodun?", a: "Pehle parent se permission lein. Bachche ka naam aur parent ka mobile number likhein, number padhkar sunayein aur “Bachcha register karein” dabayein. Us number se sign in karne par parent ko bachcha dikhega." },
        { q: "Parent ka number badal gaya, ya bachche par check karne ka mark hai. Kya karun?", a: "Bachche ko kholein aur “Parent ka number badlein” dabayein. Purane number par bachcha turant dikhna band ho jaata hai. Kisi ne kaha ho ki bachcha unka nahi hai, to number check karke phir save karein." },
        { q: "Attendance jaldi kaise bharun?", a: "Jo nahi aaye, unhe absent karein. Phir “Baaki sabko present karein” aur “Attendance save karein” dabayein. Save kiye hue din ko baad mein theek kar sakte hain." },
        { q: "Kya attendance aur Tap download kar sakte hain?", a: "Haan. Attendance ya Tap kholein, phir “Excel ke liye download karein” dabayein, 31 din tak ke liye. File mein bachchon ke naam hain, isliye sirf zaroori logon ko dein aur baad mein delete kar dein." },
        { q: "Dashboard mein kya dikhta hai?", a: "Aaj kaun aaya, kaunse kaam baaki hain, aur attendance, Tap aur quizzes kaise chal rahe hain. “Please inka haal poochein” mein 2 ya zyada din se absent bachche hain. Unke naam sirf us Shivir ke managers, Central managers aur super admins dekhte hain." },
        { q: "Notice kaise bhejun?", a: "Upar bell dabayein, phir “Notice post karein”. Yeh aapke Shivir ko jaata hai aur 30 din dikhta hai. “Baad mein dikhayein” se aage ka time chunein. Sabko notice sirf super admin aur Central manager bhej sakte hain." },
        { q: "Kisi ko role kaise dun?", a: "Pehle unka account hona chahiye. Central manager aur super admin “Users aur roles” kholein, naam, phone ya email se vyakti ko khojein, “Role jodein” mein chunein aur “Lagu karein” dabayein. Shivir manager ke liye Shivir bhi chunein. Central manager sirf super admin banate hain." },
        { q: "Din ka programme kaise jodun?", a: "Shivir manager ise badal sakte hain. Shivir kholein aur “Programme mein jodein” dabayein. Tareekh, time aur naam likhein. “Yeh din copy karein” se wahi items doosre din mein judte hain." },
        { q: "Groups, apne Tap, absence notice ya contact kaise jodun?", a: "Shivir page par “Shivir manage karein” mein apna Shivir chunein aur “Groups, Tap aur absence notice” kholein. Wahan sab kuch optional hai. Absent save hone ke 5 minute baad parents ko pata chalta hai." },
        { q: "Book ya video kaise jodun?", a: "“PDF ya video jodein” dabayein: PDF 15 MB tak, video 60 MB tak, ya YouTube link. Phir Shivir manager, library admin, Central manager ya super admin “Approve aur publish karein” dabate hain. Wahi jodein jise share karne ki permission ho." },
        { q: "Quiz kaise banaun?", a: "Yeh Quiz admin, Central manager aur super admin kar sakte hain. Quizzes mein “Manage” kholein aur “Naya quiz” dabayein. Timed ya live aur taiyaar rules chunein, jinhe “Time aur rules” mein badal sakte hain. AI sawaal suggest ya translate kar sakta hai. “Publish karein” se pehle har sawaal check karein." },
        { q: "Live quiz kaise chalaun?", a: "Lobby 15 minute pehle apne aap khulti hai aur quiz apne aap shuru hota hai. Chahein to “Lobby kholein”, “Abhi shuru karein” ya “5 minute baad” dabayein. Aapka internet toote, to bhi quiz chalta rehta hai." },
        { q: "Results kahan hain, aur kya unhe download kar sakte hain?", a: "“Manage” mein “Results” kholein. “Yeh results download karein”, ya 92 din tak ke liye “Kai dinon ke results download karein” chunein, Excel ya CSV mein. File mein naam, time, score aur answers hain, isliye soch-samajhkar hi dein." },
        { q: "Audit trail mein kya dikhta hai?", a: "Sirf super admin Audit khol sakte hain. Ismein app bhar mein kisne kya kiya, kaunsi feature ya action, aur kab, yeh sab dikhta hai. Password, code, chat ya answers nahi. Yeh 365 din rakha jaata hai." },
      ],
    },
    permissions: {
      heading: "Permissions, thode mein", intro: "Inme se kuch bhi zaroori nahi hai. Baaki app inke bina bhi chalta hai.",
      list: [
        { name: "Notifications", why: "Quizzes, notices, events aur roz ke reminders ke liye." },
        { name: "Location", why: "Pachkhan ke samay ke liye. Yeh aapke phone mein hi rehti hai." },
        { name: "Microphone", why: "Likhne ki jagah bolkar poochne ke liye. Tap karne ke baad hi sunta hai." },
        { name: "Camera aur photos", why: "Profile photo ke liye, agar aap lagana chahein." },
      ],
    },
    contact: {
      heading: "Contact aur madad", intro: "Jawaab nahi mila?",
      steps: ["Bachche, attendance ya event ke baare mein: apne Shivir ke organizer se poochein.", "App ke baare mein: Profile mein ‘Sujhav ya samasya batayein’ dabayein.", "Account ya privacy ke baare mein, ya sign-in na ho: neeche diye contact par likhein. Sign-in ka code kabhi kisi ko na bhejein."],
    },
  },
};
