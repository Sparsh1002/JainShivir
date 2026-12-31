import assert from "node:assert/strict";
import test from "node:test";
import { addableRoles, lockedUser, mayChange, openShivirs, pageList } from "../app/_components/users-list.ts";

const shivirs = [
  { id: "a", name: "Summer Shivir", archived: false },
  { id: "b", name: "Winter Shivir", archived: false },
  { id: "c", name: "Old Shivir", archived: true },
];
const person = (more = {}) => ({ id: "1", name: "Asha", self: false, superAdmin: false, roles: [], shivirs: [], avatar: null, email: null, phone: null, ...more });

test("only a super admin is offered the Central manager role", () => {
  assert.deepEqual(addableRoles(person(), true, shivirs), ["central_admin", "shivir_admin", "quiz_admin", "library_admin"]);
  assert.deepEqual(addableRoles(person(), false, shivirs), ["shivir_admin", "quiz_admin", "library_admin"]);
  const central = person({ roles: ["central_admin"] });
  assert.equal(mayChange("central_admin", central, false), false);
  assert.equal(mayChange("central_admin", central, true), true);
  assert.equal(mayChange("quiz_admin", central, false), true);
});

test("roles already held are not offered again", () => {
  assert.deepEqual(addableRoles(person({ roles: ["quiz_admin", "library_admin"] }), false, shivirs), ["shivir_admin"]);
  const manager = person({ shivirs: [shivirs[0]] });
  assert.deepEqual(openShivirs(manager, shivirs).map(({ id }) => id), ["b"]);
  assert.deepEqual(addableRoles(person({ shivirs: [shivirs[0], shivirs[1]] }), false, shivirs), ["quiz_admin", "library_admin"]);
  assert.deepEqual(addableRoles(person(), false, []), ["quiz_admin", "library_admin"]);
});

test("nobody changes their own roles or a super admin's", () => {
  for (const user of [person({ self: true }), person({ superAdmin: true })]) {
    assert.equal(lockedUser(user), true);
    assert.deepEqual(addableRoles(user, true, shivirs), []);
    assert.equal(mayChange("quiz_admin", user, true), false);
  }
});

test("page numbers keep the first, the last and the pages around the current one", () => {
  assert.deepEqual(pageList(1, 1), [1]);
  assert.deepEqual(pageList(3, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageList(1, 20), [1, 2, 3, 4, 5, null, 20]);
  assert.deepEqual(pageList(4, 20), [1, 2, 3, 4, 5, null, 20]);
  assert.deepEqual(pageList(10, 20), [1, null, 9, 10, 11, null, 20]);
  assert.deepEqual(pageList(20, 20), [1, null, 16, 17, 18, 19, 20]);
  for (let pages = 8; pages <= 30; pages += 1) {
    for (let page = 1; page <= pages; page += 1) {
      const list = pageList(page, pages);
      assert.ok(list.length <= 7 && list.includes(page), `${page} of ${pages}`);
      list.forEach((value, index) => {
        if (value === null) assert.ok(list[index + 1] - list[index - 1] > 2, `${page} of ${pages} hides one page only`);
        else if (index && list[index - 1] !== null) assert.equal(value, list[index - 1] + 1, `${page} of ${pages}`);
      });
    }
  }
});
