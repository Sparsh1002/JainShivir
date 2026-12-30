import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { textSizes } from "../app/_components/device-boot.ts";
import { backToList, holdSheet, leaveSheet, listTop, nameGroup } from "../app/_components/group-history.ts";
import { permissionSummary } from "../app/_components/permission-summary.ts";
import { profileGroups } from "../app/_components/workspace-access.ts";
import { accountMessages } from "../app/_i18n/account-messages.ts";
import { avatarMessages } from "../app/_i18n/avatar-messages.ts";
import { extraMessages } from "../app/_i18n/extra-messages.ts";
import { helpMessages } from "../app/_i18n/help-messages.ts";
import { placeMessages } from "../app/_i18n/place-messages.ts";
import { profilePageMessages } from "../app/_i18n/profile-page-messages.ts";

const read = (path) => readFile(new URL(`../app/${path}`, import.meta.url), "utf8");

test("profile text has the same placeholders in every language", () => {
  const placeholders = (value) => typeof value === "string" ? (value.match(/\{\w+\}/g) ?? []).sort()
    : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, placeholders(item)]));
  for (const messages of [accountMessages, profilePageMessages]) for (const locale of ["hi", "hinglish"]) assert.deepEqual(placeholders(messages[locale]), placeholders(messages.en), locale);
});

test("there are exactly three text sizes, and every row on Profile has a name", () => {
  assert.equal(textSizes.length, 3);
  for (const locale of ["en", "hi", "hinglish"]) {
    assert.deepEqual(Object.keys(extraMessages[locale].comfort.sizes), [...textSizes], locale);
    assert.deepEqual(Object.keys(profilePageMessages[locale].names), [...profileGroups], locale);
  }
});

test("profile field ids are used once, so every label reaches its own field", async () => {
  const source = await read("_components/details-sheet.tsx") + await read("_components/profile-panel.tsx");
  const ids = [...source.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id).filter((id) => id.startsWith("profile-"));
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of source.matchAll(/htmlFor="([^"]+)"/g)) assert.ok(ids.includes(target), target);
  assert.match(await read("_components/group-list.tsx"), /profile-group-\$\{id\}/, "the rows need their own prefix");
});

// A small copy of the browser's history. Going back finishes only when it is asked to, as in a real browser.
function browser(hash) {
  const entries = [{ hash: "#home", state: null }, { hash, state: null }];
  let at = 1;
  const target = new EventTarget();
  globalThis.window = Object.assign(target, {
    scrollY: 0,
    location: { get hash() { return entries[at].hash; } },
    history: {
      get state() { return entries[at].state; },
      replaceState(state, _, place) { entries[at] = { hash: place, state }; },
      pushState(state, _, place) { entries.splice(++at, Infinity, { hash: place, state }); },
      back() { this.waiting = (this.waiting ?? 0) + 1; },
    },
  });
  return { entries, finish() { at -= window.history.waiting ?? 0; window.history.waiting = 0; target.dispatchEvent(new Event("popstate")); } };
}

test("a group on a phone is one step in the history, and Back returns to the closed list", () => {
  const { entries, finish } = browser("#profile");
  window.scrollY = 260;
  nameGroup("text", false);
  nameGroup("text", false);
  nameGroup("sound", false);
  assert.deepEqual(entries.map(({ hash }) => hash), ["#home", "#profile", "#profile/sound"]);
  // Two quick taps on the open row must not leave Profile.
  assert.equal(backToList(), true);
  assert.equal(backToList(), true);
  finish();
  assert.equal(window.location.hash, "#profile");
  assert.equal(listTop(), 260);
  assert.equal(backToList(), false, "the next Back belongs to the browser");
});

test("a direct address gets the closed list under it, and beside the list nothing is added", () => {
  const direct = browser("#profile/reminders").entries;
  nameGroup("reminders", false);
  assert.deepEqual(direct.map(({ hash }) => hash), ["#home", "#profile", "#profile/reminders"]);
  const wide = browser("#profile").entries;
  for (const group of ["text", "sound", "reading"]) nameGroup(group, true);
  assert.deepEqual(wide.map(({ hash }) => hash), ["#home", "#profile/reading"]);
});

test("an open sheet is one more step, and Back closes only the sheet", async () => {
  const { entries, finish } = browser("#profile");
  nameGroup("details", false);
  let closed = 0;
  let release = holdSheet(() => { closed += 1; });
  assert.deepEqual(entries.map(({ hash }) => hash), ["#home", "#profile", "#profile/details", "#profile/details"]);
  window.history.back();
  finish();
  release();
  await null;
  assert.equal(closed, 1);
  assert.equal(window.history.waiting, 0, "the sheet's own step is already gone");
  assert.equal(window.location.hash, "#profile/details");

  // Closed by its button. Two parts of the page notice that, and only one step may go.
  release = holdSheet(() => { closed += 1; });
  release();
  leaveSheet();
  await null;
  assert.equal(window.history.waiting, 1);
  finish();
  assert.equal(window.location.hash, "#profile/details");
  assert.equal(closed, 1);
});

test("a sheet with an unsaved change stays when the person does not want to leave", async () => {
  const { entries, finish } = browser("#profile");
  const release = holdSheet(() => false);
  window.history.back();
  finish();
  assert.equal(entries.length, 3);
  assert.equal(window.history.state.overSheet, true, "the next Back asks again");
  release();
  await null;
  finish();
  assert.equal(window.location.hash, "#profile");
});

test("Shravak or Shravika is asked at signup and in the Jain avatar, and nowhere else", async () => {
  const users = [];
  for (const file of await readdir(new URL("../app/_components/", import.meta.url))) if (/<FacePicker/.test(await read(`_components/${file}`))) users.push(file);
  assert.deepEqual(users.sort(), ["avatar-builder.tsx", "sign-in.tsx", "signup-profile-form.tsx"]);
  assert.ok(!profileGroups.includes("who"));
  assert.match(await read("_components/signup-profile-form.tsx"), /\{!chosen && <FacePicker/, "asked once");
});

test("Shravak and Shravika have as many faces, so switching keeps the place", async () => {
  const lists = [.../shrav(?:ak|ika): (\[[^\]]+\])/g[Symbol.matchAll](await read("_components/sadhak.tsx"))].map(([, list]) => JSON.parse(list));
  assert.equal(lists.length, 2);
  assert.equal(lists[0].length, lists[1].length);
});

test("Help leads to the picture on Profile and uses the words on the buttons", () => {
  for (const locale of ["en", "hi", "hinglish"]) {
    const all = JSON.stringify(helpMessages[locale]);
    assert.ok(all.includes(`“${avatarMessages[locale].heading}”`), locale);
    assert.ok(all.includes(`“${accountMessages[locale].save}”`), locale);
  }
});

test("the closed Permissions row says what matters, and never counts", () => {
  for (const locale of ["en", "hi", "hinglish"]) {
    const page = profilePageMessages[locale];
    const words = placeMessages[locale].permissions;
    const says = (location, microphone, notifications) => permissionSummary({ location, microphone, notifications }, page, words);
    assert.equal(permissionSummary({}, page, words), null);
    assert.equal(says("ask", "ask", "ask"), page.waiting);
    assert.equal(says("allowed", "ask", "allowed"), page.waiting);
    assert.equal(says("ask", "blocked", "allowed"), page.blocked.replace("{names}", words.names.microphone));
    assert.equal(says("allowed", "allowed", "allowed"), page.allowed);
    assert.equal(says("allowed", "allowed", "missing"), page.allowed);
    assert.equal(says("insecure", "insecure", "insecure"), words.states.insecure);
  }
});
