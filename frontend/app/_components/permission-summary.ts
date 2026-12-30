import type { PlaceMessages } from "../_i18n/place-messages";
import type { ProfilePageMessages } from "../_i18n/profile-page-messages";
import type { Access, PermissionKind } from "./device-access";

// What the closed Permissions row says. It is empty until the device has answered.
export function permissionSummary(access: Partial<Record<PermissionKind, Access>>, page: ProfilePageMessages, words: PlaceMessages["permissions"]) {
  const kinds = Object.keys(access) as PermissionKind[];
  const blocked = kinds.filter((kind) => access[kind] === "blocked");
  if (blocked.length) return page.blocked.replace("{names}", blocked.map((kind) => words.names[kind]).join(", "));
  const states = Object.values(access);
  if (states.includes("ask")) return page.waiting;
  // Something this device does not have cannot be waiting for an answer.
  if (states.includes("allowed")) return page.allowed;
  const [state] = states;
  return state === "insecure" || state === "missing" ? words.states[state] : null;
}
