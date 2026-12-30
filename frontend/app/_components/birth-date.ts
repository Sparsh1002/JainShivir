export const firstBirthDate = "1900-01-01";

// The newest date of birth an adult can have today, by the date in India. The server counts the same way.
export function latestBirthDate() {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).split("-");
  return `${Number(year) - 18}-${month}-${month === "02" && day === "29" ? "28" : day}`;
}
