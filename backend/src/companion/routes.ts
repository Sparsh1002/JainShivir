import { Readable } from "node:stream";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { perMinute } from "../limits.js";
import { noteProblem } from "../logs/service.js";
import { cleanQuestion, type PastTurn } from "./guard.js";
import { depths, maxCallName, type MemoryChange } from "./memory.js";
import { largestRecording, recordingTypes, type Ear, type SpokenLanguage } from "./listen.js";
import type { Locale } from "./notes.js";
import { lengths, type Length } from "./references.js";
import type { Companion } from "./service.js";
import type { Asked, Speech } from "./speech.js";
import { teachers, type Teacher } from "./who.js";

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const locale = { enum: ["en", "hi", "hinglish"] };
const text = (maxLength: number, minLength = 1) => ({ type: "string", minLength, maxLength });
const object = (properties: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
// "extra" may be missing. An older app on a phone does not send it.
const optional = (properties: Record<string, object>, extra: Record<string, object>) => ({ ...object(properties), properties: { ...properties, ...extra } });

function untilClosed(reply: FastifyReply) {
  const left = new AbortController();
  reply.raw.on("close", () => left.abort());
  return left.signal;
}

const minute = 60_000;
// Early text is extra work, so it is only for one person at a time, and not while a voice is being made.
function createTurns() {
  const heard = new Map<string, number>();
  let voices = 0;
  return {
    makesVoice(reply: FastifyReply) {
      voices++;
      reply.raw.once("close", () => voices--);
    },
    speaks(id: string) {
      for (const [other, at] of heard) if (Date.now() - at > minute / 12) heard.delete(other);
      heard.set(id, Date.now());
    },
    free: () => voices === 0 && heard.size < 2,
  };
}

export const companionRoutes: FastifyPluginAsync<{ companion: Companion; speech?: Speech; ear?: Ear }> = async (app, { companion, speech, ear }) => {
  app.get<{ Querystring: { locale: Locale } }>("/companion", { schema: { querystring: object({ locale }) } },
    async (request) => ({ ...await companion.overview(accountId(request), request.query.locale), speech: Boolean(speech), listen: await ear?.ready() ?? false }));

  const turns = createTurns();
  // One sentence as sound. The app asks for the sentences of an answer together and plays them in order.
  if (speech) app.post<{ Body: Asked }>("/companion/speech", {
    bodyLimit: 4 * 1024, config: perMinute(120),
    schema: { body: {
      type: "object", additionalProperties: false, required: ["locale", "voice", "text"],
      properties: { locale, voice: { enum: ["woman", "man"] }, text: text(240), stream: { type: "boolean" }, place: { type: "integer", minimum: 0, maximum: 200 } },
    } },
  }, async (request, reply) => {
    const line = cleanQuestion(request.body.text);
    if (!line) return reply.code(400).send({ error: "bad_request" });
    turns.makesVoice(reply);
    const result = await speech.say(accountId(request), { ...request.body, text: line }, untilClosed(reply));
    if (result.kind === "sound") {
      const { type, bytes } = result.sound;
      return reply.type(type).send(Buffer.isBuffer(bytes) ? bytes : Readable.from(bytes, { objectMode: false }));
    }
    return reply.code(result.kind === "used_up" ? 429 : 503).send({ error: result.kind });
  });

  // A spoken question as text, with the language it was spoken in. Only a recording is accepted, never an address.
  if (ear) app.register(async (scope) => {
    scope.addContentTypeParser(recordingTypes, { parseAs: "buffer", bodyLimit: largestRecording }, (_request, content, done) => done(null, content));
    const before = { enum: ["hi", "en"] };
    const typeOf = (request: FastifyRequest) => request.headers["content-type"]!.split(";")[0].trim().toLowerCase();
    // The person has just paused, so this may already be the whole question. It has its own limit, so the one for questions is not used up.
    // 204 means not now, and the app goes on without.
    scope.post<{ Body: Buffer; Querystring: { before?: SpokenLanguage } }>("/companion/listen/early", {
      bodyLimit: largestRecording, config: perMinute(60),
      schema: { querystring: { type: "object", additionalProperties: false, properties: { before } } },
    }, async (request, reply) => {
      if (!Buffer.isBuffer(request.body) || !request.body.length) return reply.code(400).send({ error: "bad_request" });
      turns.speaks(accountId(request));
      if (!turns.free()) return reply.code(204).send();
      const result = await ear.hear(typeOf(request), request.body, untilClosed(reply), request.query.before);
      return result.kind === "heard" ? result.heard : reply.code(204).send();
    });
    scope.post<{ Body: Buffer; Querystring: { before?: SpokenLanguage } }>("/companion/listen", {
      bodyLimit: largestRecording, config: perMinute(20),
      schema: { querystring: { type: "object", additionalProperties: false, properties: { before } } },
    }, async (request, reply) => {
      if (!Buffer.isBuffer(request.body) || !request.body.length) return reply.code(400).send({ error: "bad_request" });
      const type = typeOf(request);
      turns.speaks(accountId(request));
      const result = await ear.hear(type, request.body, untilClosed(reply), request.query.before);
      if (result.kind === "heard") return result.heard;
      return reply.code(result.kind === "bad_recording" ? 400 : 503).send({ error: result.kind });
    });
  });

  // One JSON object per line: the mode first, then pieces of text, then done, blocked, or failed.
  app.post<{ Body: { locale: Locale; question: string; history: PastTurn[]; length?: Length; teacher?: Teacher } }>("/companion/ask", {
    bodyLimit: 64 * 1024, config: perMinute(10),
    schema: {
      body: optional({
        locale, question: text(600),
        history: { type: "array", maxItems: 4, items: object({ question: text(600), answer: text(6_200), proof: text(64) }) },
      }, { length: { enum: lengths }, teacher: { enum: teachers } }),
    },
  }, async (request, reply) => {
    const question = cleanQuestion(request.body.question);
    if (!question) return reply.code(400).send({ error: "invalid_question" });
    const signal = untilClosed(reply);
    const { raw } = reply;
    reply.hijack();
    raw.writeHead(200, {
      ...reply.getHeaders() as Record<string, string>, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no",
    });
    const write = (event: object) => { if (!raw.destroyed) raw.write(`${JSON.stringify(event)}\n`); };
    try {
      await companion.ask(accountId(request), request.body.locale, question, request.body.history, signal, write, request.body.length, request.body.teacher);
    } catch (error) {
      // The question itself stays out of the log.
      if (!signal.aborted) noteProblem(request, error);
      if (!signal.aborted) request.log.warn("A companion reply failed.");
      write({ failed: true });
    }
    raw.end();
  });

  // What is remembered between visits. Both answer with what is left.
  app.post<{ Body: MemoryChange }>("/companion/memory", {
    bodyLimit: 1024, config: perMinute(30),
    schema: { body: object({ enabled: { type: "boolean" }, depth: { enum: depths }, callName: text(maxCallName, 0) }) },
  }, (request) => companion.remember(accountId(request), request.body));
  app.post("/companion/memory/forget", { bodyLimit: 1024, config: perMinute(30) }, (request) => companion.forget(accountId(request)));

  app.post<{ Body: { locale: Locale; topic: string; count: number } }>("/companion/quiz", {
    bodyLimit: 1024, config: perMinute(10),
    schema: { body: object({ locale, topic: text(120, 0), count: { type: "integer", minimum: 1, maximum: 10 } }) },
  }, (request, reply) => companion.quiz(accountId(request), request.body.locale, cleanQuestion(request.body.topic), request.body.count, untilClosed(reply)));

  app.post<{ Body: { id?: string; answered: number; correct: number } }>("/companion/practice", {
    bodyLimit: 256, config: perMinute(20),
    schema: {
      body: {
        ...object({ id: { type: "string", format: "uuid" }, answered: { type: "integer", minimum: 1, maximum: 10 }, correct: { type: "integer", minimum: 0, maximum: 10 } }),
        // The id is optional, because a page kept for offline use may be an older one.
        required: ["answered", "correct"],
      },
    },
  }, async (request, reply) => {
    const { id, answered, correct } = request.body;
    if (correct > answered) return reply.code(400).send({ error: "bad_request" });
    await companion.practised(accountId(request), answered, correct, id);
    return reply.code(204).send();
  });

  // Quiz staff only. Both return drafts that a person checks before anything is published.
  app.post<{ Body: { locale: Locale; topic: string; count: number } }>("/quiz-admin/suggest", {
    bodyLimit: 1024, config: perMinute(10),
    schema: { body: object({ locale, topic: text(120, 0), count: { type: "integer", minimum: 1, maximum: 10 } }) },
  }, async (request, reply) => {
    const result = await companion.suggest(accountId(request), request.body.locale, cleanQuestion(request.body.topic), request.body.count, untilClosed(reply));
    return result ?? reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Body: { from: Locale; to: Locale; texts: string[] } }>("/quiz-admin/translate", {
    bodyLimit: 64 * 1024, config: perMinute(30),
    schema: { body: object({ from: locale, to: locale, texts: { type: "array", minItems: 1, maxItems: 60, items: text(600) } }) },
  }, async (request, reply) => {
    const { from, to, texts } = request.body;
    if (from === to) return reply.code(400).send({ error: "bad_request" });
    const result = await companion.translate(accountId(request), from, to, texts, untilClosed(reply));
    if (result.kind === "translated") return { texts: result.texts };
    return reply.code(result.kind === "not_found" ? 404 : 409).send({ error: result.kind });
  });
};
