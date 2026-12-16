import assert from "node:assert/strict";
import { test } from "node:test";
import { formatHistoryDate, selectLinkedChild } from "../app/_components/parent-history-model.ts";

test("the child picker keeps the selected link and falls back when access changes", () => {
  const first = { childId: "first", shivirId: "one", displayName: "Sample Child", shivirName: "First Shivir" };
  const second = { ...first, childId: "second", shivirId: "two", shivirName: "Second Shivir" };
  assert.equal(selectLinkedChild([first, second], ""), first);
  assert.equal(selectLinkedChild([first, second], second.childId), second);
  assert.equal(selectLinkedChild([second, first], first.childId), first);
  assert.equal(selectLinkedChild([first], second.childId), first);
  assert.equal(selectLinkedChild([], first.childId), undefined);
});

test("history dates use the calendar day and localize the month", () => {
  assert.equal(formatHistoryDate("2028-02-29", "en"), "29 February 2028");
  assert.equal(formatHistoryDate("2028-02-29", "hinglish"), "29 February 2028");
  assert.match(formatHistoryDate("2028-02-29", "hi"), /29 फ़रवरी 2028|29 फरवरी 2028/);
});
