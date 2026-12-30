import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { rememberShivir } from "../audit/service.js";
import { calendarDateSchema, isCalendarDate } from "../calendar-date.js";
import { shivirParams, uuidSchema, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import { cleanText } from "../modules/routes.js";
import type { Programme, ProgrammeDraft } from "./service.js";

type DayParams = ShivirParams & { eventDate: string };

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const itemParams = { type: "object", required: ["id"], properties: { id: uuidSchema } };
const dayParams = { type: "object", required: ["shivirId", "eventDate"], properties: { shivirId: uuidSchema, eventDate: calendarDateSchema } };
const time = { type: "string", pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" };
const itemBody = {
  type: "object", additionalProperties: false, required: ["date", "startsAt", "endsAt", "title", "note"],
  properties: {
    date: calendarDateSchema, startsAt: time, endsAt: { anyOf: [time, { type: "null" }] },
    title: { type: "string", minLength: 1, maxLength: 120 }, note: { type: "string", maxLength: 300 },
  },
};
const copyBody = { type: "object", additionalProperties: false, required: ["to"], properties: { to: calendarDateSchema } };

// A year each way is plenty for a Shivir, and catches a mistyped year.
const isNear = (date: string) => isCalendarDate(date) && Math.abs(Date.parse(date) - Date.now()) < 366 * 86_400_000;

function readDraft(input: ProgrammeDraft): ProgrammeDraft | null {
  const title = cleanText(input.title);
  const note = cleanText(input.note);
  if (!title || (input.note.trim() && note === null) || !isNear(input.date) || (input.endsAt !== null && input.endsAt <= input.startsAt)) return null;
  return { ...input, title, note: note ?? "" };
}

export const programmeRoutes: FastifyPluginAsync<{ programme: Programme }> = async (app, { programme }) => {
  app.get("/programme", (request) => programme.overview(accountId(request)));
  app.get<{ Params: DayParams }>("/shivirs/:shivirId/programme/:eventDate", { schema: { params: dayParams } }, async (request, reply) => {
    const { shivirId, eventDate } = request.params;
    if (!isCalendarDate(eventDate)) return reply.code(400).send({ error: "invalid_date" });
    return await programme.day(accountId(request), shivirId, eventDate) ?? reply.code(404).send({ error: "not_found" });
  });

  app.post<{ Params: ShivirParams; Body: ProgrammeDraft }>("/shivirs/:shivirId/programme", {
    bodyLimit: 4096, config: perMinute(60), schema: { params: shivirParams, body: itemBody },
  }, async (request, reply) => {
    const draft = readDraft(request.body);
    if (!draft) return reply.code(400).send({ error: "invalid_item" });
    const result = await programme.add(accountId(request), request.params.shivirId, draft);
    if ("refused" in result) return reply.code(result.refused === "not_found" ? 404 : 409).send({ error: result.refused });
    return reply.code(201).send({ id: result.id });
  });
  app.patch<{ Params: { id: string }; Body: ProgrammeDraft }>("/programme/:id", {
    bodyLimit: 4096, config: perMinute(60), schema: { params: itemParams, body: itemBody },
  }, async (request, reply) => {
    const draft = readDraft(request.body);
    if (!draft) return reply.code(400).send({ error: "invalid_item" });
    const result = await programme.edit(accountId(request), request.params.id, draft);
    if ("refused" in result) return reply.code(result.refused === "not_found" ? 404 : 409).send({ error: result.refused });
    rememberShivir(request, result.shivirId);
    return reply.code(204).send();
  });
  app.post<{ Params: DayParams; Body: { to: string } }>("/shivirs/:shivirId/programme/:eventDate/copy", {
    bodyLimit: 1024, config: perMinute(20), schema: { params: dayParams, body: copyBody },
  }, async (request, reply) => {
    const { shivirId, eventDate } = request.params;
    const { to } = request.body;
    if (!isCalendarDate(eventDate) || !isNear(to) || to === eventDate) return reply.code(400).send({ error: "invalid_date" });
    const result = await programme.copy(accountId(request), shivirId, eventDate, to);
    if ("refused" in result) return reply.code(result.refused === "not_found" ? 404 : 409).send({ error: result.refused });
    return { copied: result.copied };
  });
  app.post<{ Params: { id: string } }>("/programme/:id/remove", { config: perMinute(60), schema: { params: itemParams } }, async (request, reply) => {
    const removed = await programme.remove(accountId(request), request.params.id);
    if (!removed) return reply.code(404).send({ error: "not_found" });
    rememberShivir(request, removed.shivirId);
    return reply.code(204).send();
  });
};
