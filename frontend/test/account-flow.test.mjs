import assert from "node:assert/strict";
import { test } from "node:test";
import { authScreen, formatWait, normalizeOtp, retrySeconds, secondsRemaining } from "../app/_components/account-flow.ts";
import { emptyPhoneDraft, normalizeSignInPhone, phoneCountries, phoneDraftAfterInput, showPhone } from "../app/_components/phone-number.ts";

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

test("typed and pasted codes tolerate spaces, hyphens, and Hindi numerals", () => {
  assert.equal(normalizeOtp(" १२३-४५६ "), "123456");
  assert.equal(normalizeOtp("123 456"), "123456");
  assert.doesNotMatch(normalizeOtp("Your code is 123 456"), /^\d{6}$/);
});

test("phone validation respects national plans of different lengths and normalizes international paste", () => {
  assert.equal(normalizeSignInPhone({ country: "IN", number: "98765 43210" }), "+919876543210");
  assert.equal(normalizeSignInPhone({ country: "FR", number: "612345678" }), "+33612345678");
  assert.equal(normalizeSignInPhone({ country: "GB", number: "020 7946 0018" }), "+442079460018");
  assert.equal(normalizeSignInPhone({ country: "FR", number: "020 7946 0018" }), null);
  assert.equal(normalizeSignInPhone({ country: "US", number: "2025550114 ext 9" }), null);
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
