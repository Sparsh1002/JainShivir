// On a phone the closed list on Profile and the group opened from it are two places in the browser's history. Back closes
// the group, and only the next Back leaves Profile. Beside the list nothing is covered, so there a group is only named in the address.
// An open sheet is one more place with the same address, so Back closes only the sheet.
type Entry = { overList?: boolean; overSheet?: boolean; listTop?: number } | null;
const entry = () => window.history.state as Entry;
const isOverList = () => entry()?.overList === true;
const isOverSheet = () => entry()?.overSheet === true;
let sheets = 0;

// Where the closed list stood when a group was opened from it.
export const listTop = () => entry()?.listTop;

// A second tap before the browser has gone back must not leave Profile.
let returning = false;
export function backToList() {
  if (!isOverList()) return false;
  if (!returning) {
    returning = true;
    window.addEventListener("popstate", () => { returning = false; }, { once: true });
    window.history.back();
  }
  return true;
}

// Brings the address in line with the open group. A direct address and the search get the closed list put under them.
export function nameGroup(group: string | null, beside: boolean) {
  const { history, location } = window;
  // Under an open sheet the address stays as it is.
  if (sheets) return;
  const place = group ? `#profile/${group}` : "#profile";
  if (!group && backToList()) return;
  if (group && !beside && !isOverList()) {
    history.replaceState({ ...history.state, listTop: Math.round(window.scrollY) }, "", "#profile");
    history.pushState({ overList: true }, "", place);
  } else if (location.hash !== place) history.replaceState(history.state, "", place);
}

// Another language is another page. It takes the place of this one, so Back does not return to the old language.
export function replacePage(address: string) {
  if (!isOverList()) return window.location.replace(address);
  window.addEventListener("hashchange", (event) => event.stopImmediatePropagation(), { once: true, capture: true });
  window.addEventListener("popstate", () => window.location.replace(address), { once: true });
  window.history.back();
}

// Takes away the place of a sheet that is no longer open, also after a reload. It waits, because one sheet can follow another at once.
let leaving = false;
export function leaveSheet() {
  queueMicrotask(() => {
    if (sheets || leaving || !isOverSheet() || !window.location.hash.startsWith("#profile")) return;
    leaving = true;
    window.addEventListener("popstate", () => { leaving = false; }, { once: true });
    window.history.back();
  });
}

// "onBack" returns false when the sheet stays, for example because the person does not want to lose a change.
export function holdSheet(onBack: () => boolean | void) {
  const { history, location } = window;
  const place = location.hash;
  const cover = () => { if (!isOverSheet()) history.pushState({ ...history.state, overSheet: true }, "", place); };
  // A link to another page also arrives here, and that page closes the sheet itself.
  const back = () => { if (!isOverSheet() && location.hash === place && onBack() === false) cover(); };
  sheets += 1;
  cover();
  window.addEventListener("popstate", back);
  return () => {
    sheets -= 1;
    window.removeEventListener("popstate", back);
    leaveSheet();
  };
}
