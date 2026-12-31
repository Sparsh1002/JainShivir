import { getCities, isStateCode } from "@vishivish18/india-states-cities";
import { isCalendarDate } from "../calendar-date.js";

const genders = ["male", "female"] as const;
const schoolClasses = ["nursery_kg", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "college"] as const;
export type ChildDetails = {
  displayName: string;
  guardianName: string | null;
  gender: (typeof genders)[number] | null;
  birthDate: string | null;
  schoolClass: (typeof schoolClasses)[number] | null;
  state: string | null;
  city: string | null;
};
// All that a parent may change. The guardian's number is not here, because it decides who sees the child.
export const detailNames = ["displayName", "guardianName", "gender", "birthDate", "schoolClass", "state", "city"] as const satisfies readonly (keyof ChildDetails)[];

function cleanName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  return name && [...name].length <= 120 && !/\p{Cc}/u.test(name) ? name : null;
}
// Up to today in India.
const isPastDate = (value: string) => isCalendarDate(value) && value >= "1900-01-01" && value <= new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

// Reads only what was sent. Any other field is refused and not skipped, so nobody believes a number was saved here.
export function readDetails(input: unknown): { details: Partial<ChildDetails> } | { error: string } {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { error: "bad_request" };
  const body = input as Record<string, unknown>;
  const sent = Object.keys(body);
  if (!sent.length || sent.some((key) => !(detailNames as readonly string[]).includes(key))) return { error: "bad_request" };
  const details: Partial<ChildDetails> = {};

  if ("displayName" in body) {
    const name = cleanName(body.displayName);
    if (!name) return { error: "bad_request" };
    details.displayName = name;
  }
  if ("guardianName" in body) {
    const name = cleanName(body.guardianName);
    if (body.guardianName !== null && !name) return { error: "invalid_guardian_name" };
    details.guardianName = name;
  }
  if ("gender" in body) {
    const gender = genders.find((one) => one === body.gender) ?? null;
    if (body.gender !== null && !gender) return { error: "bad_request" };
    details.gender = gender;
  }
  if ("schoolClass" in body) {
    const schoolClass = schoolClasses.find((one) => one === body.schoolClass) ?? null;
    if (body.schoolClass !== null && !schoolClass) return { error: "bad_request" };
    details.schoolClass = schoolClass;
  }
  if ("birthDate" in body) {
    const { birthDate } = body;
    if (birthDate !== null && !(typeof birthDate === "string" && isPastDate(birthDate))) return { error: "invalid_birth_date" };
    details.birthDate = birthDate;
  }
  // A city means nothing without its state, so they are always sent together.
  if ("state" in body || "city" in body) {
    const { state, city } = body;
    if (state === null && city === null) Object.assign(details, { state, city });
    else if (typeof state === "string" && typeof city === "string" && isStateCode(state) && getCities(state).includes(city)) Object.assign(details, { state, city });
    else return { error: "invalid_location" };
  }
  return { details };
}
