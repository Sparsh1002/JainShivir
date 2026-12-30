import type { Locale } from "./messages";

const en = {
  opening: "Opening the book...", failed: "This PDF could not be opened. Check your connection and try again.",
  page: "Page {page} of {total}", progress: "{page} of {total} · {percent}%", timeLeft: "About {count} min left",
  goTo: "Go to page", pageNumber: "Page number", go: "Go", previous: "Previous page", next: "Next page",
  zoom: "Zoom", larger: "Larger", smaller: "Smaller",
  settings: "Reading settings", layout: "How to read", modes: { pages: "Pages", scroll: "Scroll" },
  paper: "Page color", papers: { white: "White", sepia: "Sepia", night: "Night" }, dim: "Dim the screen",
  turnSound: "Page turn sound", turnSoundHint: "A soft paper sound when you turn a page", soundsOff: "Sounds are off in the app's settings",
  lists: "Contents and bookmarks", contents: "Contents", bookmarks: "Bookmarks",
  addMark: "Bookmark this page", removeMark: "Remove the bookmark from this page", removeMarkOn: "Remove bookmark, page {page}", noMarks: "No bookmarks yet. Tap the ribbon at the top to keep a page here.",
  searchBook: "Search in this book", searchWords: "Word or name", noWords: "The pages of this book are pictures, so its words cannot be searched.", searching: "Searching...", notFound: "These words were not found in this book.",
  matchOf: "Match {at} of {total}", matchList: "List of pages", previousMatch: "Previous match", nextMatch: "Next match",
  resume: "Continue, page {page}", resumeVideo: "Continue watching", onYouTube: "Open in YouTube", youtubeHelp: "If the owner of a video does not allow it to play here, open it in YouTube.",
};

export type ViewerMessages = typeof en;

export const viewerMessages: Record<Locale, ViewerMessages> = {
  en,
  hi: {
    opening: "पुस्तक खुल रही है...", failed: "यह PDF नहीं खुल सकी। इंटरनेट देखकर फिर कोशिश करें।",
    page: "पृष्ठ {page} / {total}", progress: "{page} / {total} · {percent}%", timeLeft: "लगभग {count} मिनट बाकी",
    goTo: "पृष्ठ पर जाएँ", pageNumber: "पृष्ठ संख्या", go: "जाएँ", previous: "पिछला पृष्ठ", next: "अगला पृष्ठ",
    zoom: "ज़ूम", larger: "बड़ा करें", smaller: "छोटा करें",
    settings: "पढ़ने की सेटिंग", layout: "कैसे पढ़ें", modes: { pages: "पन्ने", scroll: "स्क्रॉल" },
    paper: "पन्ने का रंग", papers: { white: "सफ़ेद", sepia: "क्रीम", night: "रात" }, dim: "रोशनी कम करें",
    turnSound: "पन्ना पलटने की आवाज़", turnSoundHint: "पन्ना पलटने पर काग़ज़ की हल्की आवाज़", soundsOff: "ऐप की सेटिंग में आवाज़ बंद है",
    lists: "विषय सूची और बुकमार्क", contents: "विषय सूची", bookmarks: "बुकमार्क",
    addMark: "इस पृष्ठ पर बुकमार्क लगाएँ", removeMark: "इस पृष्ठ से बुकमार्क हटाएँ", removeMarkOn: "बुकमार्क हटाएँ, पृष्ठ {page}", noMarks: "अभी कोई बुकमार्क नहीं है। पृष्ठ याद रखने के लिए ऊपर रिबन दबाएँ।",
    searchBook: "इस पुस्तक में खोजें", searchWords: "शब्द या नाम", noWords: "इस पुस्तक के पृष्ठ चित्र हैं, इसलिए शब्द नहीं खोजे जा सकते।", searching: "खोज रहे हैं...", notFound: "ये शब्द इस पुस्तक में नहीं मिले।",
    matchOf: "मिला {at} / {total}", matchList: "पृष्ठों की सूची", previousMatch: "पिछली जगह", nextMatch: "अगली जगह",
    resume: "आगे पढ़ें, पृष्ठ {page}", resumeVideo: "आगे देखें", onYouTube: "YouTube में खोलें", youtubeHelp: "कुछ वीडियो उनके मालिक की अनुमति न होने से यहाँ नहीं चलते। उन्हें YouTube में खोलें।",
  },
  hinglish: {
    opening: "Book khul rahi hai...", failed: "Yeh PDF nahi khul saki. Connection check karke phir koshish karein.",
    page: "Page {page} / {total}", progress: "{page} / {total} · {percent}%", timeLeft: "Lagbhag {count} min baaki",
    goTo: "Page par jaayein", pageNumber: "Page number", go: "Jaayein", previous: "Pichhla page", next: "Agla page",
    zoom: "Zoom", larger: "Bada karein", smaller: "Chhota karein",
    settings: "Padhne ki settings", layout: "Kaise padhein", modes: { pages: "Pages", scroll: "Scroll" },
    paper: "Page ka rang", papers: { white: "White", sepia: "Cream", night: "Raat" }, dim: "Roshni kam karein",
    turnSound: "Page palatne ki awaaz", turnSoundHint: "Page palatne par kaagaz ki halki awaaz", soundsOff: "App ki settings mein awaaz band hai",
    lists: "Contents aur bookmarks", contents: "Contents", bookmarks: "Bookmarks",
    addMark: "Is page par bookmark lagayein", removeMark: "Is page se bookmark hatayein", removeMarkOn: "Bookmark hatayein, page {page}", noMarks: "Abhi koi bookmark nahi hai. Page yaad rakhne ke liye upar ribbon dabayein.",
    searchBook: "Is book mein khojein", searchWords: "Shabd ya naam", noWords: "Is book ke pages pictures hain, isliye shabd nahi khoje ja sakte.", searching: "Khoj rahe hain...", notFound: "Yeh shabd is book mein nahi mile.",
    matchOf: "Mila {at} / {total}", matchList: "Pages ki list", previousMatch: "Pichhli jagah", nextMatch: "Agli jagah",
    resume: "Aage padhein, page {page}", resumeVideo: "Aage dekhein", onYouTube: "YouTube mein kholein", youtubeHelp: "Kuch videos owner ki permission na hone se yahan nahi chalte. Unhe YouTube mein kholein.",
  },
};
