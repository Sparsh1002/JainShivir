// The counting behind the date and the time picker. Days are text such as "2026-12-27" and times such as "18:30",
// exactly as they are stored, so nothing here can depend on a time zone.
const two = (value: number) => String(value).padStart(2, "0");
const pad = (year: number) => String(year).padStart(4, "0");
const split = (day: string) => day.split("-").map(Number);
export const yearOf = (day: string) => Number(day.slice(0, 4));

const isLeap = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
export const daysIn = (year: number, month: number) => month === 2 ? isLeap(year) ? 29 : 28 : [4, 6, 9, 11].includes(month) ? 30 : 31;

export function addDays(day: string, count: number) {
  const moved = new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000);
  return Number.isNaN(moved.getTime()) || moved.getUTCFullYear() < 1 || moved.getUTCFullYear() > 9999 ? day : moved.toISOString().slice(0, 10);
}

// The same date in another month. 31 January becomes 28 or 29 February.
export function addMonths(day: string, count: number) {
  const [year, month, date] = split(day);
  const months = year * 12 + month - 1 + count;
  const nextYear = Math.floor(months / 12);
  if (nextYear < 1 || nextYear > 9999) return day;
  const nextMonth = months - nextYear * 12 + 1;
  return `${pad(nextYear)}-${two(nextMonth)}-${two(Math.min(date, daysIn(nextYear, nextMonth)))}`;
}

export type Limits = { min?: string; max?: string };
export const allowed = (day: string, { min, max }: Limits) => (!min || day >= min) && (!max || day <= max);
export const within = (day: string, { min, max }: Limits) => min && day < min ? min : max && day > max ? max : day;

// Weeks that start on Monday, as everywhere in the app. Places outside the month stay empty.
export function monthWeeks(day: string) {
  const [year, month] = split(day);
  const start = `${pad(year)}-${two(month)}`;
  const first = Date.parse(`${start}-01T00:00:00Z`) / 86_400_000;
  const blanks = (((first + 3) % 7) + 7) % 7;
  const places: (string | null)[] = [...Array<null>(blanks).fill(null), ...Array.from({ length: daysIn(year, month) }, (_, index) => `${start}-${two(index + 1)}`)];
  while (places.length % 7) places.push(null);
  return Array.from({ length: places.length / 7 }, (_, week) => places.slice(week * 7, week * 7 + 7));
}

// The keys of the W3C date picker. Null for every other key.
export function dayAtKey(day: string, key: string, shift: boolean) {
  const weekday = (((Date.parse(`${day}T00:00:00Z`) / 86_400_000 + 3) % 7) + 7) % 7;
  switch (key) {
    case "ArrowLeft": return addDays(day, -1);
    case "ArrowRight": return addDays(day, 1);
    case "ArrowUp": return addDays(day, -7);
    case "ArrowDown": return addDays(day, 7);
    case "Home": return addDays(day, -weekday);
    case "End": return addDays(day, 6 - weekday);
    case "PageUp": return addMonths(day, shift ? -12 : -1);
    case "PageDown": return addMonths(day, shift ? 12 : 1);
    default: return null;
  }
}

// How far a key moves in a grid that is not made of days.
export function stepAtKey(key: string, columns: number, page = columns) {
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns, PageUp: -page, PageDown: page, Home: -Infinity, End: Infinity };
  return steps[key] ?? 0;
}

// Every year of a birth date, but only the years nearby when there is no real limit.
export function yearsAround(day: string, { min = "0001-01-01", max = "9999-12-31" }: Limits) {
  const near = yearOf(max) - yearOf(min) <= 130 ? Infinity : 12;
  const first = Math.max(yearOf(min), yearOf(day) - near);
  const last = Math.min(yearOf(max), yearOf(day) + near);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

export const minuteOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export function timeAt(minute: number) {
  const inDay = ((minute % 1440) + 1440) % 1440;
  return `${two(Math.floor(inDay / 60))}:${two(inDay % 60)}`;
}

export const hourOf = (time: string) => Number(time.slice(0, 2)) % 12 || 12;
export const isAfternoon = (time: string) => Number(time.slice(0, 2)) >= 12;
export const withHour = (time: string, hour: number, afternoon = isAfternoon(time)) => `${two((hour % 12) + (afternoon ? 12 : 0))}:${time.slice(3, 5)}`;
export const withMinute = (time: string, minute: number) => `${time.slice(0, 2)}:${two(minute)}`;

// Digits as they are typed, also Hindi ones. Two at most.
export const digitsOf = (text: string) => text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966)).replace(/\D/g, "").slice(0, 2);

// 1 to 12 keeps the morning or the afternoon. 0 and 13 to 23 are hours of the 24-hour clock. Null while it is not an hour.
export function typeHour(time: string, digits: string) {
  const hour = Number(digits);
  if (!digits || hour > 23) return null;
  return hour === 0 || hour > 12 ? withHour(time, hour, hour > 12) : withHour(time, hour);
}
export function typeMinute(time: string, digits: string) {
  return digits && Number(digits) < 60 ? withMinute(time, Number(digits)) : null;
}
