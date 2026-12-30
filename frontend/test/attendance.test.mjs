import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attendanceBatch, attendanceDraftLocked, attendanceReducer, confirmsAttendanceBatch,
  initialAttendanceState, isEventDate, selectedStatus, shivirToday, tapChoices,
} from "../app/_components/attendance-state.ts";
import { groupQuery, keptGroup, rememberedGroup, rememberGroup } from "../app/_components/group-choice.ts";

const first = { childId: "one", displayName: "Sample Child", status: null, revision: 0 };
const second = { childId: "two", displayName: "Sample Child", status: "present", revision: 2 };
const page = { children: [first, second], nextOffset: 50 };
const loaded = () => attendanceReducer(initialAttendanceState, { type: "loaded", page });
const choose = (state, row, status) => attendanceReducer(state, { type: "choose", childId: row.childId, status });

test("the roster defaults to the Shivir calendar day and rejects invalid dates", () => {
  assert.equal(shivirToday(new Date("2026-12-08T18:29:59Z")), "2026-12-08");
  assert.equal(shivirToday(new Date("2026-12-08T18:30:00Z")), "2026-12-09");
  assert.equal(isEventDate("2028-02-29"), true);
  for (const date of ["", "0000-01-01", "2026-02-29", "2028-02-30", "2026-12-8"]) {
    assert.equal(isEventDate(date), false);
  }
});

test("only edited rows are sent, with clear marks and saved revisions preserved", () => {
  let state = choose(loaded(), first, "absent");
  state = choose(state, second, null);
  state = choose(state, first, null);
  const marks = attendanceBatch(state);
  assert.deepEqual(marks, [{ childId: second.childId, status: null, expectedRevision: 2 }]);
  assert.equal(selectedStatus(state, second), null);

  const confirmation = [{ childId: second.childId, status: null, revision: 3 }];
  assert.equal(confirmsAttendanceBatch(marks, confirmation), true);
  assert.equal(confirmsAttendanceBatch(marks, []), false);
  assert.equal(confirmsAttendanceBatch(marks, [{ ...confirmation[0], childId: first.childId }]), false);
  assert.equal(confirmsAttendanceBatch(marks, [{ ...confirmation[0], revision: 2 }]), false);
  assert.equal(confirmsAttendanceBatch(marks, [{ ...confirmation[0], status: "present" }]), false);

  state = attendanceReducer(state, { type: "saving" });
  state = attendanceReducer(state, { type: "saved", marks: confirmation });
  assert.equal(state.feedback, "saved");
  assert.equal(state.page.nextOffset, 50);
  assert.deepEqual(state.page.children, [first, { ...second, status: null, revision: 3 }]);
  assert.deepEqual(attendanceBatch(state), []);
});

test("an uncertain save locks the draft so retry sends the identical request", () => {
  let state = choose(loaded(), first, "present");
  const attempted = attendanceBatch(state);
  state = attendanceReducer(state, { type: "saving" });
  assert.equal(attendanceDraftLocked(state), true);
  state = attendanceReducer(state, { type: "saveFailed", error: "saveFailed" });
  assert.equal(attendanceDraftLocked(state), true);
  assert.equal(choose(state, first, null), state);
  assert.deepEqual(attendanceBatch(state), attempted);

  state = attendanceReducer(state, { type: "saving" });
  const replay = [{ childId: first.childId, status: "present", revision: 1 }];
  assert.equal(confirmsAttendanceBatch(attempted, replay), true);
  state = attendanceReducer(state, { type: "saved", marks: replay });
  assert.equal(attendanceDraftLocked(state), false);
  assert.deepEqual(attendanceBatch(state), []);
});

test("conflicts keep the draft until review and use the newer revision only after review", () => {
  let state = choose(loaded(), first, "present");
  state = choose(state, second, "absent");
  const attempted = attendanceBatch(state);
  state = attendanceReducer(state, {
    type: "conflict", conflicts: [{ childId: first.childId, status: "absent", revision: 1 }],
  });
  assert.equal(attendanceDraftLocked(state), true);
  assert.deepEqual(attendanceBatch(state), attempted);
  assert.deepEqual(state.page.children, page.children);

  state = attendanceReducer(state, { type: "review" });
  assert.equal(attendanceDraftLocked(state), false);
  assert.equal(state.feedback, "reviewed");
  assert.deepEqual(attendanceBatch(state), [
    { ...attempted[0], expectedRevision: 1 },
    attempted[1],
  ]);
  assert.deepEqual(attendanceReducer(state, { type: "reset" }), initialAttendanceState);
});

test("the shared draft flow preserves the Tap catalog when recording, correcting, and clearing entries", () => {
  const catalog = [
    { code: "ayambil", labels: { en: "Ayambil", hi: "आयंबिल", hinglish: "Ayambil" } },
    { code: "ekasana", labels: { en: "Ekasana", hi: "एकासन", hinglish: "Ekasana" } },
  ];
  let state = attendanceReducer(initialAttendanceState, { type: "loaded", page: { ...page, catalog } });
  for (const [status, expectedRevision] of [["ayambil", 0], ["ekasana", 1], [null, 2]]) {
    state = choose(state, state.page.children[0], status);
    const batch = attendanceBatch(state);
    assert.deepEqual(batch, [{ childId: first.childId, status, expectedRevision }]);
    const marks = [{ childId: first.childId, status, revision: expectedRevision + 1 }];
    assert.ok(confirmsAttendanceBatch(batch, marks));
    state = attendanceReducer(state, { type: "saved", marks });
    assert.equal(state.page.children[0].status, status);
    assert.deepEqual(state.page.catalog, catalog);
  }
});

test("a hidden Tap entry is offered only where it is already saved", () => {
  const labels = { en: "A", hi: "अ", hinglish: "A" };
  const catalog = [{ code: "upvas", labels, hidden: false }, { code: "own-1", labels, hidden: true }, { code: "ayambil", labels }];
  const codes = (row) => tapChoices(catalog, row).map(({ code }) => code);
  assert.deepEqual(codes(first), ["upvas", "ayambil"]);
  assert.deepEqual(codes({ ...second, status: "own-1" }), ["upvas", "own-1", "ayambil"]);
});

test("the chosen group is remembered for each Shivir and forgotten when the group is gone", (t) => {
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
  t.after(() => { delete globalThis.localStorage; });
  rememberGroup("one", "bal");
  assert.deepEqual([rememberedGroup("one"), rememberedGroup("two")], ["bal", ""]);
  rememberGroup("one", "");
  assert.equal(store.size, 0);

  const groups = [{ id: "bal", name: "Bal" }];
  assert.deepEqual([keptGroup("bal", groups), keptGroup("none", groups), keptGroup("old", groups)], ["bal", "none", ""]);
  assert.deepEqual([keptGroup("none", []), keptGroup("bal", [])], ["", ""], "a Shivir without groups shows everyone");
  assert.deepEqual([groupQuery(""), groupQuery("none")], ["", "&group=none"]);

  globalThis.localStorage = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  rememberGroup("one", "bal");
  assert.equal(rememberedGroup("one"), "bal", "still remembered while the app is open");
});
