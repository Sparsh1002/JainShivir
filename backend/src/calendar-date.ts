export const calendarDateSchema = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" };

export function isCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return !value.startsWith("0000") && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// India is five and a half hours ahead, and a birthday starts there at midnight.
export function isAdultBirthDate(value: string, now = new Date()) {
  if (!isCalendarDate(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const eighteenthBirthday = Date.UTC(year + 18, month - 1, day);
  // Avoid Date.UTC's special handling of years 0–99.
  return year >= 1900 && eighteenthBirthday <= now.getTime() + 5.5 * 3_600_000;
}
