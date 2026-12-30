import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { buildApp } from "../src/app.js";
import type { AuthService } from "../src/auth/service.js";
import { createEar, largestRecording, readListenConfig } from "../src/companion/listen.js";
import type { Companion } from "../src/companion/service.js";
import type { ChildAccess } from "../src/children/access.js";

const origin = "http://127.0.0.1:3000";

// Stands in for voice/listen.py.
async function service(t: TestContext, answer: { status: number; body: string }) {
  const seen: { type?: string; url?: string; bytes: number }[] = [];
  const server = createServer(async (request, response) => {
    if (request.url === "/health") return response.end();
    let bytes = 0;
    for await (const part of request) bytes += (part as Buffer).length;
    seen.push({ type: request.headers["content-type"], url: request.url, bytes });
    response.writeHead(answer.status, { "Content-Type": "application/json" }).end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  return { seen, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

function app(t: TestContext, url: string, warned: () => void = () => {}) {
  const auth = { mode: "local", getSession: async (token: string) => ["me", "you"].includes(token) ? { id: token } : null } as unknown as AuthService;
  const companion = { overview: async () => ({ ai: false }) } as unknown as Companion;
  const built = buildApp({ webOrigins: [origin], auth, childAccess: {} as ChildAccess, companion, ear: createEar(url, warned) });
  t.after(() => built.close());
  return {
    send: (type: string, payload: Buffer | string, who = "me", query = "", path = "") => built.inject({
      method: "POST", url: `/companion/listen${path}${query}`, payload, headers: { origin, "content-type": type, cookie: `shivir_session=${who}` },
    }),
    overview: () => built.inject({ url: "/companion?locale=en", headers: { cookie: "shivir_session=me" } }),
  };
}

test("a recording comes back as text with its language, from phones of every kind", async (t) => {
  const { seen, url } = await service(t, { status: 200, body: JSON.stringify({ text: "मोक्ष क्या है?", language: "hi" }) });
  const { send, overview } = app(t, url);
  for (const type of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg; codecs=opus", "audio/wav"]) {
    const response = await send(type, Buffer.alloc(2_000, 1));
    assert.equal(response.statusCode, 200, type);
    assert.deepEqual(response.json(), { text: "मोक्ष क्या है?", language: "hi" });
  }
  assert.deepEqual(seen.map(({ type }) => type), ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"]);
  assert.equal((await overview()).json().listen, true);
});

test("the language of the last question is passed on, and nothing else can be", async (t) => {
  const { seen, url } = await service(t, { status: 200, body: JSON.stringify({ text: "क्यों?", language: "hi" }) });
  const { send } = app(t, url);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1), "me", "?before=hi")).statusCode, 200);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1))).statusCode, 200);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1), "me", "?before=ur")).statusCode, 400);
  assert.deepEqual(seen.map((one) => one.url), ["/listen?before=hi", "/listen"]);
});

test("only a signed-in person can send a recording, and only a recording of a normal size", async (t) => {
  const { seen, url } = await service(t, { status: 200, body: JSON.stringify({ text: "", language: null }) });
  const { send } = app(t, url);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1), "nobody")).statusCode, 401);
  assert.equal((await send("audio/webm", Buffer.alloc(largestRecording + 1, 1))).statusCode, 413);
  assert.equal((await send("audio/webm", Buffer.alloc(0))).statusCode, 400);
  assert.equal((await send("audio/mpegurl", "http://example.org/a.m3u8")).statusCode, 415);
  assert.equal((await send("application/json", JSON.stringify({ url: "http://example.org/a.webm" }))).statusCode, 400);
  assert.equal(seen.length, 0);
});

test("a broken recording is told apart from a service that is off", async (t) => {
  const broken = await service(t, { status: 400, body: "" });
  assert.equal((await app(t, broken.url).send("audio/webm", Buffer.alloc(10, 1))).statusCode, 400);
  let warnings = 0;
  for (const body of ["not json", JSON.stringify({ text: "سامایک", language: "ur" })]) {
    const wrong = await service(t, { status: 200, body });
    assert.equal((await app(t, wrong.url, () => warnings++).send("audio/webm", Buffer.alloc(10, 1))).statusCode, 503);
  }
  const off = app(t, "http://127.0.0.1:9", () => warnings++);
  assert.equal((await off.send("audio/webm", Buffer.alloc(10, 1))).statusCode, 503);
  assert.equal((await off.overview()).json().listen, false);
  assert.equal(warnings, 3);
});

test("someone who cancels stops the work without a warning", async () => {
  const left = new AbortController();
  left.abort();
  assert.deepEqual(await createEar("http://127.0.0.1:9", () => assert.fail()).hear("audio/webm", Buffer.alloc(1), left.signal), { kind: "unavailable" });
});

test("the address must be this machine or HTTPS", () => {
  assert.equal(readListenConfig({}), undefined);
  assert.equal(readListenConfig({ LISTEN_URL: "http://127.0.0.1:4011/" }), "http://127.0.0.1:4011");
  assert.equal(readListenConfig({ LISTEN_URL: "https://listen.example.org" }), "https://listen.example.org");
  for (const address of ["http://192.168.1.4:4011", "file:///tmp", "https://me:secret@example.org", "nonsense"]) assert.throws(() => readListenConfig({ LISTEN_URL: address }));
});

test("the early text after a pause has a limit of its own, and is never an error", async (t) => {
  const { seen, url } = await service(t, { status: 200, body: JSON.stringify({ text: "मोक्ष क्या", language: "hi" }) });
  const { send } = app(t, url);
  const early = (query = "", who = "me") => send("audio/webm", Buffer.alloc(10, 1), who, query, "/early");
  assert.deepEqual((await early("?before=hi")).json(), { text: "मोक्ष क्या", language: "hi" });
  assert.deepEqual(seen.map((one) => one.url), ["/listen?before=hi"]);
  assert.equal((await early("", "nobody")).statusCode, 401);
  for (let count = 0; count < 25; count++) assert.equal((await early()).statusCode, 200);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1))).statusCode, 200);
  // Two people at once: both still get their final text, but nothing early.
  assert.equal((await early("", "you")).statusCode, 204);
  assert.equal((await send("audio/webm", Buffer.alloc(10, 1), "you")).statusCode, 200);
  const broken = await service(t, { status: 500, body: "" });
  assert.equal((await app(t, broken.url).send("audio/webm", Buffer.alloc(10, 1), "me", "", "/early")).statusCode, 204);
});
