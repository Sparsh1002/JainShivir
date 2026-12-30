import { getCities, getStates, isStateCode } from "@vishivish18/india-states-cities";
import { isAdultBirthDate } from "../calendar-date.js";
import { isAvatar } from "../profile/avatar.js";
import { normalizeEmail, normalizeAccountName } from "./email.js";
import { normalizePhone } from "./phone.js";

export type SignupProfile = {
  displayName: string;
  birthDate: string;
  avatar: string;
  state: string;
  city: string;
  contactEmail: string | null;
  contactPhone: string | null;
};

export function signupLocations(state?: string) {
  if (state === undefined) return { states: getStates().map(({ code, name, nameHi }) => ({ code, name, nameHi })) };
  if (!isStateCode(state)) return null;
  return { cities: getCities(state) };
}

export function validateSignupProfile(input: Record<string, unknown>):
  { profile: SignupProfile } | { error: "invalid_name" | "invalid_birth_date" | "invalid_avatar" | "invalid_location" | "invalid_email" | "invalid_phone" } {
  const displayName = typeof input.displayName === "string" ? normalizeAccountName(input.displayName) : null;
  if (!displayName) return { error: "invalid_name" };
  const { birthDate, avatar, state, city } = input;
  if (typeof birthDate !== "string" || !isAdultBirthDate(birthDate)) return { error: "invalid_birth_date" };
  if (!isAvatar(avatar)) return { error: "invalid_avatar" };
  if (typeof state !== "string" || !isStateCode(state) || typeof city !== "string" ||
    city.length > 100 || !getCities(state).includes(city)) return { error: "invalid_location" };
  const contactEmail = typeof input.contactEmail === "string" ? normalizeEmail(input.contactEmail, "email") : null;
  const contactPhone = typeof input.contactPhone === "string" ? normalizePhone(input.contactPhone) : null;
  if (input.contactEmail !== undefined && !contactEmail) return { error: "invalid_email" };
  if (input.contactPhone !== undefined && !contactPhone) return { error: "invalid_phone" };
  return { profile: { displayName, birthDate, avatar, state, city, contactEmail, contactPhone } };
}
