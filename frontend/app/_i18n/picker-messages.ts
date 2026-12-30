import type { Locale } from "./messages";

const en = {
  chooseDate: "Choose a date", chooseTime: "Choose a time", date: "Date", time: "Time", close: "Close",
  earlier: "Earlier month", later: "Later month", change: "{month}. Choose another month or year", chooseYear: "Choose the year", chooseMonth: "{year}: choose the month",
  clear: "Clear", done: "Done", hour: "Hour", minute: "Minute", less: "One minute earlier", more: "One minute later",
  needDate: "Please choose a date.", needTime: "Please choose a time.", range: "Please choose a date from {from} to {to}.",
};

export const pickerMessages: Record<Locale, typeof en> = {
  en,
  hi: {
    chooseDate: "तारीख चुनें", chooseTime: "समय चुनें", date: "तारीख", time: "समय", close: "बंद करें",
    earlier: "पिछला महीना", later: "अगला महीना", change: "{month}। दूसरा महीना या वर्ष चुनें", chooseYear: "वर्ष चुनें", chooseMonth: "{year}: महीना चुनें",
    clear: "हटाएँ", done: "ठीक है", hour: "घंटा", minute: "मिनट", less: "एक मिनट पहले", more: "एक मिनट बाद",
    needDate: "कृपया तारीख चुनें।", needTime: "कृपया समय चुनें।", range: "कृपया {from} से {to} तक की तारीख चुनें।",
  },
  hinglish: {
    chooseDate: "Tareekh chunein", chooseTime: "Time chunein", date: "Tareekh", time: "Time", close: "Band karein",
    earlier: "Pichhla mahina", later: "Agla mahina", change: "{month}. Doosra mahina ya saal chunein", chooseYear: "Saal chunein", chooseMonth: "{year}: mahina chunein",
    clear: "Hatayein", done: "Theek hai", hour: "Ghanta", minute: "Minute", less: "Ek minute pehle", more: "Ek minute baad",
    needDate: "Please tareekh chunein.", needTime: "Please time chunein.", range: "Please {from} se {to} tak ki tareekh chunein.",
  },
};
