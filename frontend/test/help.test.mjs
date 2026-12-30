import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import test from "node:test";
import { helpMessages, helpTopics, staffReaders } from "../app/_i18n/help-messages.ts";
import { languages } from "../app/_i18n/messages.ts";
import { deletionText, operator, policyCopy, privacyText } from "../app/_i18n/privacy-text.ts";
import { signupPolicy } from "../app/_i18n/signup-policy.ts";
import { termsText } from "../app/_i18n/terms-text.ts";

const locales = ["en", "hi", "hinglish"];
const topics = [...helpTopics, "staff"];
const policies = { privacy: privacyText, terms: termsText, "delete-account": deletionText };
const every = (value) => typeof value === "string" ? [value] : Object.values(value ?? {}).flatMap(every);

// Names, order, and lengths, without the words.
function shape(value) {
  if (typeof value === "string") return "text";
  if (Array.isArray(value)) return value.map(shape);
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, key === "id" ? inner : shape(inner)]));
}

test("every language has the same questions, sections, lists, and tables", () => {
  for (const text of [helpMessages, policyCopy, signupPolicy, ...Object.values(policies)]) {
    for (const locale of locales) assert.deepEqual(shape(text[locale]), shape(text.en), locale);
  }
});

test("help answers are complete, short, and not repeated", () => {
  for (const locale of locales) {
    const items = topics.flatMap((topic) => helpMessages[locale].items[topic]);
    assert.ok(items.length >= 45 && items.length <= 70, `${items.length} questions`);
    assert.equal(new Set(items.map(({ q }) => q)).size, items.length);
    for (const { q, a } of items) {
      assert.ok(q.trim() && a.trim());
      assert.ok(a.length <= 480, `${locale}: ${q} (${a.length})`);
    }
  }
  assert.equal(staffReaders.length, helpMessages.en.items.staff.length);
  assert.ok(!helpTopics.includes("staff"), "the search on every page must not show staff questions to parents");
});

test("each language uses its own letters", () => {
  const texts = (locale) => every([helpMessages[locale].items, privacyText[locale].sections.map(({ heading, body }) => [heading, body]), termsText[locale].sections.map(({ heading, body }) => [heading, body])]);
  for (const line of texts("hi")) assert.match(line, /[\u0900-\u097f]/, line);
  for (const locale of ["en", "hinglish"]) for (const line of texts(locale)) assert.doesNotMatch(line, /[\u0900-\u097f]/, line);
});

// Curly quotes in the help text mean "the exact words on a button". A renamed button fails here, so the answer gets corrected too.
test("buttons named in the help text exist in the app", async () => {
  const folder = new URL("../app/_i18n/", import.meta.url);
  const labels = { en: new Set(), hi: new Set(), hinglish: new Set() };
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".ts") && !/^(help-messages|privacy-text|terms-text)/.test(name))) {
    let module;
    try { module = await import(new URL(file, folder)); } catch { continue; }
    for (const value of Object.values(module)) {
      const read = typeof value === "function" ? (locale) => { try { return value(locale); } catch { return null; } } : (locale) => value?.[locale];
      for (const locale of locales) for (const label of every(read(locale))) labels[locale].add(label);
    }
  }
  const missing = locales.flatMap((locale) => [...new Set(every([helpMessages[locale].items, deletionText[locale]]).flatMap((line) => [...line.matchAll(/“([^”]+)”/g)].map(([, name]) => name)))]
    .filter((name) => !labels[locale].has(name)).map((name) => `${locale}: ${name}`));
  assert.deepEqual(missing, []);
});

test("the public pages exist in all three languages, and the signup notice links to its own", () => {
  for (const page of Object.keys(policies)) for (const group of ["(hindi)", "[locale]"]) {
    assert.ok(existsSync(new URL(`../app/${encodeURIComponent(group)}/${page}/page.tsx`, import.meta.url)), `${group}/${page}`);
  }
  for (const locale of locales) assert.equal(signupPolicy[locale].link, `${languages[locale].href}privacy/`);
});

test("operator details are complete or empty, never half filled", () => {
  assert.equal(Boolean(operator.name), Boolean(operator.email));
  if (operator.email) assert.match(operator.email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/);
});
