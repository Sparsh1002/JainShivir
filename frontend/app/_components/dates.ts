// The one place where a date or a time becomes words, so the same kind looks the same on every screen:
//   shortDay    Sun, 27 Dec        with the year only when it is not this year
//   fullDay     27 December 2026   for birth dates, history, and policies
//   clockText   6:30 pm
//   momentText  Sun, 27 Dec, 6:30 pm
//   dayRange    25–31 Dec
// The names are written here, because browsers know different ones, and some have no Hindi in Latin letters.
// A day is plain text such as "2026-12-27". It is never turned into a local moment, so no time zone can move it.
const en = {
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  brief: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  week: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  weekBrief: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  letters: ["M", "T", "W", "T", "F", "S", "S"],
  today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday", ahead: (days: number) => `In ${days} days`,
};
const hiMonths = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];
const hi: typeof en = {
  months: hiMonths, brief: hiMonths,
  week: ["सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार", "रविवार"],
  weekBrief: ["सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि", "रवि"],
  letters: ["सो", "मं", "बु", "गु", "शु", "श", "र"],
  today: "आज", tomorrow: "कल", yesterday: "कल", ahead: (days) => `${days} दिन बाद`,
};
const hinglish: typeof en = {
  months: en.months, brief: en.brief,
  week: ["Somvaar", "Mangalvaar", "Budhvaar", "Guruvaar", "Shukravaar", "Shanivaar", "Ravivaar"],
  weekBrief: ["Som", "Mangal", "Budh", "Guru", "Shukra", "Shani", "Ravi"],
  letters: ["So", "Ma", "Bu", "Gu", "Shu", "Sha", "Ra"],
  today: "Aaj", tomorrow: "Kal", yesterday: "Kal", ahead: (days) => `${days} din baad`,
};

// Takes the app's language or its language tag.
const namesOf = (language: string) => language === "hi" ? hi : language === "hinglish" || language === "hi-Latn" ? hinglish : en;
const two = (value: number) => String(value).padStart(2, "0");
const split = (day: string) => day.slice(0, 10).split("-").map(Number);
const dayNumber = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`) / 86_400_000;
// 0 is Monday. 1 January 1970 was a Thursday.
export const weekdayOf = (day: string) => (((dayNumber(day) + 3) % 7) + 7) % 7;

// Shivirs are held in India, so "today" is the day there, wherever the phone is.
export const indiaDay = (now = Date.now()) => new Date(now + 5.5 * 3_600_000).toISOString().slice(0, 10);

function brief(day: string, language: string, now: number) {
  const [year, month, date] = split(day);
  return `${date} ${namesOf(language).brief[month - 1]}${year === split(indiaDay(now))[0] ? "" : ` ${year}`}`;
}

export const weekLetters = (language: string) => namesOf(language).letters;
export const weekNames = (language: string) => namesOf(language).week;
export const monthNames = (language: string) => namesOf(language).months;

export function fullDay(day: string, language: string) {
  const [year, month, date] = split(day);
  return `${date} ${namesOf(language).months[month - 1]} ${year}`;
}

export const shortDay = (day: string, language: string, now = Date.now()) => `${namesOf(language).weekBrief[weekdayOf(day)]}, ${brief(day, language, now)}`;

export function monthTitle(day: string, language: string, short = false) {
  const [year, month] = split(day);
  return `${namesOf(language)[short ? "brief" : "months"][month - 1]} ${year}`;
}

// Today, Tomorrow, Yesterday, and "In 3 days".
export function daysAway(days: number, language: string) {
  const names = namesOf(language);
  return days === 0 ? names.today : days === 1 ? names.tomorrow : days === -1 ? names.yesterday : names.ahead(days);
}

export function dayName(day: string, today: string, language: string) {
  const away = dayNumber(day) - dayNumber(today);
  return Math.abs(away) <= 1 ? daysAway(away, language) : shortDay(day, language);
}

export function dayRange(from: string, to: string, language: string, now = Date.now()) {
  if (from === to) return brief(from, language, now);
  const [fromYear, fromMonth, fromDate] = split(from);
  const [toYear, toMonth] = split(to);
  const start = fromYear !== toYear ? `${fromDate} ${namesOf(language).brief[fromMonth - 1]} ${fromYear}` : fromMonth !== toMonth ? `${fromDate} ${namesOf(language).brief[fromMonth - 1]}` : `${fromDate}`;
  const end = fromYear !== toYear ? `${split(to)[2]} ${namesOf(language).brief[toMonth - 1]} ${toYear}` : brief(to, language, now);
  return start.includes(" ") ? `${start} – ${end}` : `${start}–${end}`;
}

// "18:30" as it is said. The space keeps "pm" on the same line.
export function clockText(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${two(minute)}\u00a0${hour < 12 ? "am" : "pm"}`;
}

// A moment on this device's clock, or in the zone that is given.
function local(at: string | number | Date, timeZone?: string) {
  const date = new Date(at);
  if (!timeZone) return { day: `${String(date.getFullYear()).padStart(4, "0")}-${two(date.getMonth() + 1)}-${two(date.getDate())}`, time: `${two(date.getHours())}:${two(date.getMinutes())}` };
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: `${part("year")}-${part("month")}-${part("day")}`, time: `${part("hour")}:${part("minute")}` };
}

export const timeText = (at: string | number | Date, timeZone?: string) => clockText(local(at, timeZone).time);

export function momentText(at: string | number | Date, language: string, now = Date.now()) {
  const { day, time } = local(at);
  return `${shortDay(day, language, now)}, ${clockText(time)}`;
}

// For fields that hold a date and a time together, on this device's clock: "2026-12-27T18:30".
export function momentField(at: string) {
  const { day, time } = local(at);
  return `${day}T${time}`;
}
