export type Group = { id: string; name: string };

// "" shows everyone, and "none" the children without a group.
const keyFor = (shivirId: string) => `shivir-group:${shivirId}`;
// Used when the browser does not allow storage. The choice then lasts until the app is closed.
const kept = new Map<string, string>();

export function rememberedGroup(shivirId: string) {
  try {
    return kept.get(shivirId) ?? localStorage.getItem(keyFor(shivirId)) ?? "";
  } catch {
    return "";
  }
}

export function rememberGroup(shivirId: string, group: string) {
  try {
    if (group) localStorage.setItem(keyFor(shivirId), group);
    else localStorage.removeItem(keyFor(shivirId));
    kept.delete(shivirId);
  } catch {
    kept.set(shivirId, group);
  }
}

export function keptGroup(group: string, groups: Group[]) {
  return groups.length && (group === "none" || groups.some(({ id }) => id === group)) ? group : "";
}

export const groupQuery = (group: string) => group ? `&group=${encodeURIComponent(group)}` : "";
