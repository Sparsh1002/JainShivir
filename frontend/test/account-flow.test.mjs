import assert from "node:assert/strict";
import { test } from "node:test";
import { authScreen, formatWait, isCompleteOtp, normalizeOtp, retrySeconds, secondsRemaining } from "../app/_components/account-flow.ts";
import { normalizeAccountEmail, normalizeDemoEmail, normalizeEmail } from "../app/_components/email.ts";
import { emptyPhoneDraft, normalizeSignInPhone, phoneCountries, phoneDraftAfterInput, phoneDraftFromSaved, showPhone } from "../app/_components/phone-number.ts";

test("login and signup share the code screen, with a profile step after verification", () => {
  assert.equal(authScreen(false, false, null), "login");
  assert.equal(authScreen(true, false, null), "signup");
  assert.equal(authScreen(true, true, null), "profile");
  assert.equal(authScreen(false, false, "pending"), "code");
  assert.equal(authScreen(true, true, "pending"), "code");
  assert.equal(authScreen(true, false, null), "signup");
});

test("the OTP countdown uses the API wait and only enables at the deadline", () => {
  const start = 10_000;
  const deadline = start + retrySeconds(60) * 1_000;
  assert.equal(secondsRemaining(deadline, start), 60);
  assert.equal(secondsRemaining(deadline, deadline - 1), 1);
  assert.equal(secondsRemaining(deadline, deadline), 0);
  assert.equal(formatWait(secondsRemaining(deadline, start + 1_000)), "0:59");
  assert.equal(formatWait(retrySeconds(598)), "9:58");
  assert.equal(retrySeconds(undefined), 60);
});

test("a saved number is shown with its country code and in groups", () => {
  assert.equal(showPhone("+919876543210"), "+91 98765 43210");
  assert.equal(showPhone("not a number"), "not a number");
});

test("typed and pasted codes tolerate spaces, hyphens, Hindi numerals, and SMS wording", () => {
  assert.equal(normalizeOtp(" १२३-४५६ "), "123456");
  assert.equal(normalizeOtp("123 456"), "123456");
  assert.equal(normalizeOtp("Your code is 123 456"), "123456");
  assert.equal(normalizeOtp("123456789"), "123456");
  assert.equal(isCompleteOtp("12345"), false);
  assert.equal(isCompleteOtp("123456"), true);
});

test("email validation matches the usual mailbox rules and demo addresses", () => {
  assert.equal(normalizeEmail("  Person@Example.COM "), "person@example.com");
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizeEmail("a@b"), null);
  assert.equal(normalizeDemoEmail("demo@example.test"), "demo@example.test");
  assert.equal(normalizeDemoEmail("person@example.com"), null);
  assert.equal(normalizeAccountEmail("demo@example.test", true), "demo@example.test");
  assert.equal(normalizeAccountEmail("person@example.com", false), "person@example.com");
});

test("a saved phone number becomes a country and national draft again", () => {
  assert.deepEqual(phoneDraftFromSaved("+919876543210"), { country: "IN", number: "9876543210" });
  assert.deepEqual(phoneDraftFromSaved(null), emptyPhoneDraft);
});

test("phone validation keeps only 10 national digits and normalizes international paste", () => {
  assert.equal(normalizeSignInPhone({ country: "IN", number: "98765 43210" }), "+919876543210");
  assert.equal(normalizeSignInPhone({ country: "IN", number: "987654321" }), null);
  assert.equal(normalizeSignInPhone({ country: "IN", number: "98765432101" }), "+919876543210");
  assert.equal(normalizeSignInPhone({ country: "FR", number: "612345678" }), null);
  assert.equal(normalizeSignInPhone({ country: "US", number: "2025550114 ext 9" }), "+12025550114");
  assert.deepEqual(phoneDraftAfterInput(emptyPhoneDraft, "98765-43210abc"), { country: "IN", number: "9876543210" });
  const pasted = phoneDraftAfterInput(emptyPhoneDraft, "+1 (202) 555-0114");
  assert.deepEqual(pasted, { country: "US", number: "2025550114" });
  assert.equal(normalizeSignInPhone(pasted), "+12025550114");
});

test("the country picker includes the numbering plan's regions and localized names", () => {
  const countries = phoneCountries("en");
  assert.ok(countries.length > 200);
  assert.equal(new Set(countries.map(({ country }) => country)).size, countries.length);
  assert.equal(countries.find(({ country }) => country === "IN").dialCode, "+91");
  assert.equal(countries.find(({ country }) => country === "GB").dialCode, "+44");
  assert.match(phoneCountries("hi").find(({ country }) => country === "IN").name, /भारत/);
});
