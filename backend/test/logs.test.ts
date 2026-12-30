import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "pg";
import { buildApp } from "../src/app.js";
import { readBatch, usageEvents } from "../src/logs/events.js";
import { describeBrowserError, describeError, scrubMessage, scrubStack, shortenAddress } from "../src/logs/scrub.js";
import { createLogs, noteProblem } from "../src/logs/service.js";

const id = "3f0c5a52-8d0f-4c8e-9a55-0a4b7d1f2c11";
const batch = (changes = {}) => ({ id, by: null, version: "dev", browser: "chrome", events: [{ event: "page_opened", props: { page: "home" }, ago: 0 }], errors: [], ...changes });

test("what people typed, and every kind of secret, is taken out of error messages", () => {
  for (const [message, secret] of [
    [`Unexpected token 'M', "Mera naam Asha hai" is not valid JSON`, /Mera|Asha|naam/],
    [`Unexpected token, "she said "Asha is ill" today" is not valid`, /Asha|ill|today/],
    [`invalid input syntax for type uuid: "asha jain"`, /asha/],
    ["No answer for ‘x’ “मेरा सवाल”", /मेरा/], ["मेरा सवाल क्या है", /[^\x20-\x7e]/],
    ["'Asha' is not a valid name", /Asha/], ["Bad value: 'Asha Jain", /Asha/],
    ["Request to https://api.test/listen?key=abc123&q=karma failed", /abc123|karma|api\.test/], ["GET /children?search=asha failed", /asha/],
    ["Mail to asha.jain@example.test failed", /asha|example/], ["Call +91 98765 43210 now", /98765|43210/], ["Call 9876543210", /987/],
    ["The code 482913 is wrong", /482913/], ["code=4829", /4829/], ["password: hunter2", /hunter2/], ["Authorization: Bearer abc.def", /abc\.def/],
    ["Cookie: shivir_session=Zm9vYmFyYmF6cXV4", /Zm9v/], ["session Zm9vYmFyYmF6cXV4 expired", /Zm9v/], ["sk-proj-Ab12Cd34Ef56Gh78Ij90Kl", /Ab12|Ij90/],
    ["Invalid regular expression: /asha jain(/: Unterminated group", /asha/], ["URL constructor: asha jain is not a valid URL.", /asha/],
  ] as const) {
    assert.doesNotMatch(scrubMessage(message), secret, message);
  }
  assert.equal(scrubMessage("Cannot read properties of undefined (reading 'title')"), "Cannot read properties of undefined (reading title)", "what helps to find a fault stays");
  assert.ok(scrubMessage("word ".repeat(500)).length <= 300);
});

test("a stack keeps functions, files, and places, and nothing else", () => {
  const stack = scrubStack(["TypeError: Asha Jain typed this", "    at saveMarks (https://camp.test/_next/static/chunks/a1.js?who=asha:12:34)", "    at async Object.run (C:\\Users\\asha\\app\\dist\\tap.js:5:6)",
    "Asha Jain wrote: hello", "render@https://camp.test/_next/static/chunks/b2.js:7:8", "    at https://camp.test/en/#invite=secret:1:2"].join("\n"));
  assert.equal(stack, "saveMarks a1.js:12:34\nasync Object.run tap.js:5:6\nrender b2.js:7:8");
});

test("a database error keeps its code and rule, never the refused value", () => {
  const error = Object.assign(new Error('duplicate key value violates unique constraint "auth_phone_identities_pkey"'), {
    code: "23505", constraint: "auth_phone_identities_pkey", detail: "Key (phone)=(+919876543210) already exists.", where: "asha", hint: "asha",
  });
  const described = describeError(error);
  assert.match(described.message, /^23505 auth_phone_identities_pkey: /);
  assert.doesNotMatch(JSON.stringify(described), /98765|asha|already exists/);
  assert.deepEqual(describeError("Asha typed this"), { name: "Error", message: "", stack: "" });
});

test("a browser's own errors keep their wording, and any other error only its name", () => {
  const browser = (name: string, message: string) => describeBrowserError({ name, message, stack: "" }).message;
  assert.equal(browser("TypeError", "x is not a function"), "x is not a function");
  assert.equal(browser("Error", "Asha asked about fasting"), "");
  assert.equal(browser("Error", "Minified React error #418; visit https://react.dev/errors/418?args[]=Asha"), "Minified React error #418");
  assert.equal(describeBrowserError({ name: "Asha Jain", message: "hello", stack: "" }).name, "Error");
});

test("addresses are shortened", () => {
  assert.deepEqual(["203.0.113.77", "::ffff:203.0.113.77", "2401:4900:1c2a:9:8:7:6:5", "2401:db8::1", "::1", "nonsense"].map(shortenAddress),
    ["203.0.113.0/24", "203.0.113.0/24", "2401:4900:1c2a::/48", "2401:db8:0::/48", "0:0:0::/48", null]);
});

test("only the fixed events with their fixed values are accepted", () => {
  assert.ok(readBatch(batch()));
  const event = (changes: object) => batch({ events: [{ event: "page_opened", props: { page: "home" }, ago: 0, ...changes }] });
  const error = (changes: object) => batch({ events: [], errors: [{ kind: "error", page: "home", ago: 0, name: "TypeError", message: "", stack: "", requestId: null, ...changes }] });
  assert.ok(readBatch(error({})));
  for (const bad of [null, [], "x", {}, batch({ extra: 1 }), batch({ id: "x" }), batch({ by: "asha" }), batch({ version: "Asha Jain" }), batch({ browser: "asha" }), batch({ events: [] }),
    batch({ events: Array(51).fill(batch().events[0]) }), event({ event: "chat_text" }), event({ event: "constructor" }), event({ event: "toString", props: {} }), event({ props: { page: "asha" } }), event({ props: {} }),
    event({ props: { page: "home", words: "karma" } }), event({ props: [] }), event({ ago: -1 }), event({ ago: 8 * 86_400 }), event({ ago: "0" }), event({ text: "x" }),
    error({ message: "x".repeat(1_001) }), error({ page: "asha" }), error({ requestId: "asha" }), error({ url: "x" })]) assert.equal(readBatch(bad), null, JSON.stringify(bad)?.slice(0, 120));
  for (const props of Object.values(usageEvents)) for (const values of Object.values(props)) assert.ok(values.every((value) => /^[a-z_]{1,20}$/.test(value)));
});

test("one fault cannot fill the memory or the table, and a database that is away never fails a request", async (t) => {
  let up = false;
  const written: { repeats: number }[][] = [];
  const pool = { query: async (_sql: string, [rows]: [string]) => {
    if (!up) throw new Error("away");
    written.push(JSON.parse(rows));
    return { rowCount: 1 };
  } } as unknown as Pool;
  let warnings = 0;
  const logs = createLogs(pool, { onError: () => { warnings++; } });
  const app = buildApp({ webOrigins: [], logs });
  t.after(() => app.close());
  app.get("/broken", async (request, reply) => {
    noteProblem(request, new TypeError("x is not a function"));
    return reply.code(503).send({ error: "unavailable" });
  });
  app.get("/deep", async () => {
    await new Promise((resolve) => setTimeout(resolve, 1));
    logs.failed("ai", new Error("The AI service answered with status 500."));
    return {};
  });
  const first = await app.inject({ url: "/broken", headers: { "x-request-id": "mine", "request-id": "mine" } });
  assert.equal(first.statusCode, 503);
  assert.match(String(first.headers["x-request-id"]), /^[a-f0-9-]{36}$/, "an id is never taken from the request");
  for (let count = 1; count < 60; count++) await app.inject({ url: "/broken" });
  await logs.flush();
  assert.equal(warnings, 1);
  up = true;
  const deep = await app.inject({ url: "/deep" });
  await logs.flush();
  const rows = written.flat() as { repeats: number; route: string; requestId: string; message: string }[];
  const broken = rows.filter(({ route }) => route === "GET /broken");
  assert.equal(broken.length, 11);
  assert.equal(broken.reduce((sum, { repeats }) => sum + repeats, 0), 60);
  assert.equal(broken[0].requestId, first.headers["x-request-id"]);
  assert.equal(rows.find(({ route }) => route === "ai")?.requestId, deep.headers["x-request-id"], "work deep inside a request knows its id");

  up = false;
  for (let count = 0; count < 5_000; count++) logs.technical({ source: "server", kind: "error", route: `GET /${"abcdefghij"[count % 10]}${count}`, message: "x" });
  await logs.flush();
  up = true;
  written.length = 0;
  await logs.flush();
  assert.ok(written.flat().length <= 1_000);
});
