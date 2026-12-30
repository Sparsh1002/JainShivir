import type { Locale } from "./messages";

const en = {
  heading: "Jain avatar", person: "Face", skin: "Skin tone", muhpatti: "Muhpatti", color: "Background", glasses: "Glasses", glassesHint: "Show the avatar with glasses",
  who: "You are", kinds: { shravak: "Shravak", shravika: "Shravika" }, face: "{kind}, face {number}", letter: "Use the first letter of my name",
  skins: { "1": "Light", "2": "Wheatish", "3": "Tan", "4": "Deep" },
  muhpattis: { white: "White", edge: "Colored edge", swastik: "Swastik", none: "Without" },
  letterHint: "If you save a letter, neither Shravak nor Shravika stays chosen.",
  replaces: "When you save, this avatar will be shown instead of your photo, and the photo will be deleted.",
  leave: "Close without saving your change?", seen: "Others can see your avatar in quizzes and rankings. Your photo stays private.",
};

export type AvatarMessages = typeof en;

export const avatarMessages: Record<Locale, AvatarMessages> = {
  en,
  hi: {
    heading: "जैन अवतार", person: "चेहरा", skin: "त्वचा का रंग", muhpatti: "मुहपत्ती", color: "पीछे का रंग", glasses: "चश्मा", glassesHint: "अवतार को चश्मे के साथ दिखाएँ",
    who: "आप हैं", kinds: { shravak: "श्रावक", shravika: "श्राविका" }, face: "{kind}, चेहरा {number}", letter: "मेरे नाम का पहला अक्षर लगाएँ",
    skins: { "1": "हल्का", "2": "गेहुआँ", "3": "साँवला", "4": "गहरा" },
    muhpattis: { white: "सफ़ेद", edge: "रंगीन किनारी", swastik: "स्वस्तिक", none: "बिना" },
    letterHint: "अक्षर सहेजने पर श्रावक या श्राविका में से कुछ चुना हुआ नहीं रहेगा।",
    replaces: "सहेजने पर आपकी फ़ोटो की जगह यह अवतार दिखेगा और फ़ोटो मिट जाएगी।",
    leave: "बदलाव सहेजे बिना बंद करें?", seen: "प्रश्नोत्तरी और रैंकिंग में दूसरों को आपका अवतार दिखता है। आपकी फ़ोटो निजी रहती है।",
  },
  hinglish: {
    heading: "Jain avatar", person: "Chehra", skin: "Skin tone", muhpatti: "Muhpatti", color: "Background", glasses: "Chashma", glassesHint: "Avatar ko chashme ke saath dikhayein",
    who: "Aap hain", kinds: { shravak: "Shravak", shravika: "Shravika" }, face: "{kind}, chehra {number}", letter: "Mere naam ka pehla akshar lagayein",
    skins: { "1": "Halka", "2": "Gehua", "3": "Saanwla", "4": "Gehra" },
    muhpattis: { white: "Safed", edge: "Rangeen kinari", swastik: "Swastik", none: "Bina" },
    letterHint: "Akshar save karne par Shravak ya Shravika mein se kuch chuna hua nahi rahega.",
    replaces: "Save karne par aapki photo ki jagah yeh avatar dikhega aur photo delete ho jaayegi.",
    leave: "Badlaav save kiye bina band karein?", seen: "Quizzes aur ranking mein doosron ko aapka avatar dikhta hai. Aapki photo private rehti hai.",
  },
};