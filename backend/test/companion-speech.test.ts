import assert from "node:assert/strict";
import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { test, type TestContext } from "node:test";
import { buildApp } from "../src/app.js";
import type { AuthService } from "../src/auth/service.js";
import type { ChildAccess } from "../src/children/access.js";
import type { Companion } from "../src/companion/service.js";
import { createSpeech } from "../src/companion/speech.js";

const origin = "http://127.0.0.1:3000";
type Asked = { text: string; lang: string; voice: string; stream: boolean; place: number };

// Stands in for voice/serve.py.
async function service(t: TestContext, answer: (asked: Asked, response: ServerResponse) => unknown) {
  const seen: Asked[] = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const part of request) body += String(part);
    const asked = JSON.parse(body) as Asked;
    seen.push(asked);
    await answer(asked, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { seen, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

async function app(t: TestContext, url: string, { warned = () => {}, silence }: { warned?: () => void; silence?: number } = {}) {
  const auth = { mode: "local", getSession: async (token: string) => token === "me" ? { id: "me" } : null } as unknown as AuthService;
  const built = buildApp({ webOrigins: [origin], auth, childAccess: {} as ChildAccess, companion: {} as Companion, speech: createSpeech({ url, dailyLetters: 1_000 }, warned, silence) });
  t.after(() => built.close());
  // A real connection, because the sound arrives bit by bit.
  const address = await built.listen({ host: "127.0.0.1", port: 0 });
  return (body: object, signal?: AbortSignal) => fetch(`${address}/companion/speech`, {
    method: "POST", signal: signal ?? null, headers: { origin, "content-type": "application/json", cookie: "shivir_session=me" }, body: JSON.stringify({ locale: "hi", voice: "woman", ...body }),
  });
}

test("sound reaches the phone while the rest of the sentence is still being made", async (t) => {
  let finish = () => {};
  const { seen, url } = await service(t, async (_asked, response) => {
    response.writeHead(200, { "Content-Type": "audio/x-mulaw" }).write(Buffer.alloc(100, 1));
    await new Promise<void>((resolve) => finish = resolve);
    response.end(Buffer.alloc(50, 2));
  });
  const ask = await app(t, url);
  const response = await ask({ text: "नमस्ते।", stream: true, place: 3 });
  assert.equal(response.headers.get("content-type"), "audio/x-mulaw");
  const reader = response.body!.getReader();
  assert.equal((await reader.read()).value?.length, 100);
  finish();
  assert.equal((await reader.read()).value?.length, 50);
  assert.equal((await reader.read()).done, true);
  // Listening again needs no new sound.
  assert.equal((await (await ask({ text: "नमस्ते।", stream: true })).arrayBuffer()).byteLength, 150);
  assert.deepEqual(seen, [{ text: "नमस्ते।", lang: "hi", voice: "woman", stream: true, place: 3 }]);
});

test("a slow voice is waited for as long as it goes on, however long the sentence takes", async (t) => {
  const { url } = await service(t, async (_asked, response) => {
    response.writeHead(200, { "Content-Type": "audio/x-mulaw" });
    for (let part = 0; part < 6; part++) {
      response.write(Buffer.alloc(10, 1));
      await wait(150);
    }
    response.end();
  });
  // Six parts take 0.9 seconds, and each one may take 0.6.
  const ask = await app(t, url, { silence: 600 });
  assert.equal((await (await ask({ text: "धीरे।", stream: true })).arrayBuffer()).byteLength, 60);
});

test("a voice that stands still breaks off, is not kept, and does not use up the day", async (t) => {
  let warned = 0;
  let stuck = true;
  const { seen, url } = await service(t, (_asked, response) => {
    response.writeHead(200, { "Content-Type": "audio/x-mulaw" }).write(Buffer.alloc(10, 1));
    if (!stuck) response.end();
  });
  const ask = await app(t, url, { silence: 200, warned: () => warned++ });
  const long = { text: "अ".repeat(240), stream: true };
  for (let time = 0; time < 6; time++) await assert.rejects(async () => (await ask(long)).arrayBuffer());
  assert.equal(warned, 6);
  stuck = false;
  assert.equal((await (await ask(long)).arrayBuffer()).byteLength, 10);
  assert.equal(seen.length, 7);
});

test("a sentence that broke off is never passed on as complete", async (t) => {
  const { url } = await service(t, (_asked, response) => {
    response.writeHead(200, { "Content-Type": "audio/x-mulaw" }).write(Buffer.alloc(10, 1));
    setTimeout(() => response.destroy(), 50);
  });
  const ask = await app(t, url);
  await assert.rejects(async () => (await ask({ text: "आधा।", stream: true })).arrayBuffer());
});

test("the voice stops working when the person stops listening", async (t) => {
  let left: () => void = () => {};
  const gone = new Promise<void>((resolve) => left = resolve);
  const { url } = await service(t, (_asked, response) => {
    response.on("close", left);
    response.writeHead(200, { "Content-Type": "audio/x-mulaw" }).write(Buffer.alloc(10, 1));
  });
  const stop = new AbortController();
  const response = await (await app(t, url))({ text: "बस।", stream: true }, stop.signal);
  assert.equal(response.status, 200);
  stop.abort();
  await gone;
});

test("apps that need a whole sentence still get one, and a voice that is off says so", async (t) => {
  const { seen, url } = await service(t, (asked, response) => {
    if (asked.text === "बंद।") return response.writeHead(503).end();
    return response.writeHead(200, { "Content-Type": "audio/mpeg" }).end(Buffer.alloc(20, 1));
  });
  const ask = await app(t, url);
  const whole = await ask({ text: "पूरा।" });
  assert.equal(whole.headers.get("content-type"), "audio/mpeg");
  assert.equal(whole.headers.get("content-length"), "20");
  assert.equal(seen[0].stream, false);
  assert.equal((await ask({ text: "बंद।", stream: true })).status, 503);
  assert.equal((await ask({ text: "ठीक", stream: "yes" })).status, 400);
});
