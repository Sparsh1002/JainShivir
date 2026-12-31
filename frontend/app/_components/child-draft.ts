import type { ChildMessages } from "../_i18n/child-messages";

export const schoolClasses = ["nursery_kg", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "college"];
type DetailName = "displayName" | "guardianName" | "gender" | "birthDate" | "schoolClass" | "state" | "city";
export type ChildDetails = { displayName: string } & { [Name in Exclude<DetailName, "displayName">]?: string | null };
export type ChildDraft = Record<DetailName, string>;
export const emptyChild: ChildDraft = { displayName: "", guardianName: "", gender: "", birthDate: "", schoolClass: "", state: "", city: "" };
const names = Object.keys(emptyChild) as DetailName[];

export const cleanName = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ");
export const draftOf = (child: ChildDetails) => Object.fromEntries(names.map((name) => [name, child[name] ?? ""])) as ChildDraft;

// What the server gets. An empty field is null, and only the fields that differ from "saved" are sent.
export function detailsOf(draft: ChildDraft, saved: ChildDraft = emptyChild) {
  const cleaned = { ...draft, displayName: cleanName(draft.displayName), guardianName: cleanName(draft.guardianName) };
  const changed = names.filter((name) => cleaned[name] !== saved[name]);
  // A state and its city always go together.
  if (changed.includes("city") !== changed.includes("state")) changed.push(changed.includes("city") ? "state" : "city");
  return Object.fromEntries(changed.map((name) => [name, cleaned[name] || null])) as Partial<ChildDetails>;
}

// Whole years on that day. Someone born on 29 February is a year older on 1 March.
export function ageOn(birthDate: string, today: string) {
  return Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
}
export function ageText(birthDate: string, today: string, text: ChildMessages) {
  const years = ageOn(birthDate, today);
  return years < 1 ? text.baby : text.age.replace("{years}", String(years));
}
export const classText = (value: string, text: ChildMessages) =>
  value === "nursery_kg" ? text.nursery : value === "college" ? text.college : text.number.replace("{number}", value);
