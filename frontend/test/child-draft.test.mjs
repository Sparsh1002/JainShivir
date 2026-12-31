import assert from "node:assert/strict";
import { test } from "node:test";
import { ageOn, ageText, classText, detailsOf, draftOf, emptyChild, schoolClasses } from "../app/_components/child-draft.ts";
import { childMessages } from "../app/_i18n/child-messages.ts";

const child = { displayName: "Aarav Shah", guardianName: "Asha Shah", gender: "male", birthDate: "2015-03-01", schoolClass: "5", state: "MH", city: "Pune" };

test("only what changed is sent, and an emptied field is cleared", () => {
  const saved = draftOf(child);
  assert.deepEqual(detailsOf(saved, saved), {});
  assert.deepEqual(detailsOf({ ...saved, displayName: "  Aarav   Shah ", guardianName: " " }, saved), { guardianName: null });
  assert.deepEqual(detailsOf({ ...saved, city: "Mumbai" }, saved), { city: "Mumbai", state: "MH" }, "a city is never sent without its state");
  assert.deepEqual(detailsOf({ ...saved, state: "", city: "" }, saved), { state: null, city: null });
  assert.deepEqual(detailsOf({ ...emptyChild, displayName: "Diya" }), { displayName: "Diya" });
  assert.deepEqual(draftOf({ displayName: "Diya", city: null }), { ...emptyChild, displayName: "Diya" });
});

test("the age is counted from the birth date", () => {
  assert.equal(ageOn("2015-03-01", "2027-02-28"), 11);
  assert.equal(ageOn("2015-03-01", "2027-03-01"), 12);
  assert.equal(ageOn("2020-02-29", "2027-02-28"), 6);
  assert.equal(ageOn("2020-02-29", "2027-03-01"), 7);
  assert.equal(ageText("2026-06-01", "2027-01-01", childMessages.en), "Age: under 1");
});

test("every class has a name in each language", () => {
  assert.equal(schoolClasses.length, 14);
  for (const text of Object.values(childMessages)) assert.equal(new Set(schoolClasses.map((value) => classText(value, text))).size, 14);
  assert.deepEqual(["nursery_kg", "1", "12", "college"].map((value) => classText(value, childMessages.en)), ["Nursery or KG", "Class 1", "Class 12", "College"]);
});
