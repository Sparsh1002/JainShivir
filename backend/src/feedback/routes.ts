import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { uuidSchema } from "../children/params.js";
import { perMinute } from "../limits.js";
import { pages } from "../logs/events.js";
import type { Locale } from "../modules/languages.js";
import { cleanText } from "../modules/routes.js";
import { categories, devices, statuses, themes, type Feedback, type FeedbackDraft, type FeedbackFilter, type Status } from "./service.js";

const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const oneOf = (values: readonly string[]) => ({ type: "string", enum: values });
const locale = oneOf(["en", "hi", "hinglish"]);
const filter = { category: oneOf(categories), status: oneOf(statuses) };
const fields = {
  id: uuidSchema, category: filter.category, message: { type: "string", minLength: 10, maxLength: 2_000 }, version: { type: "string", pattern: "^[a-z0-9.-]{1,20}$" },
  page: oneOf(pages), device: oneOf(devices), locale, theme: oneOf(themes), requestId: { anyOf: [uuidSchema, { type: "null" }] },
};

export const feedbackRoutes: FastifyPluginAsync<{ feedback: Feedback }> = async (app, { feedback }) => {
  app.post<{ Body: FeedbackDraft }>("/feedback", {
    config: perMinute(10),
    bodyLimit: 16_384,
    schema: { body: { type: "object", additionalProperties: false, required: Object.keys(fields), properties: fields } },
  }, async (request, reply) => {
    const message = cleanText(request.body.message, true);
    // Counted as the database counts, after the spaces at both ends are gone.
    const length = Array.from(message ?? "").length;
    if (!message || length < 10 || length > 1_000) return reply.code(400).send({ error: "invalid_message" });
    const result = await feedback.add(accountId(request), { ...request.body, message });
    if (result === "often") return reply.code(429).send({ error: "too_much_feedback" });
    return reply.code(201).send({ saved: true });
  });

  app.get("/feedback/mine", { config: perMinute(10) }, async (request) => ({ messages: await feedback.own(accountId(request)) }));

  // Tells the app whether to show the list at all. Asking for the list itself would be refused and recorded for every Shivir admin.
  app.get("/feedback/access", async (request) => ({ canRead: await feedback.canRead(accountId(request)) }));

  app.get<{ Querystring: FeedbackFilter & { before?: string } }>("/admin/feedback", {
    schema: { querystring: { type: "object", additionalProperties: false, properties: { ...filter, before: uuidSchema } } },
  }, async (request, reply) => {
    const { before, ...wanted } = request.query;
    return await feedback.list(accountId(request), wanted, before ?? null) ?? reply.code(404).send({ error: "not_found" });
  });

  app.post<{ Params: { id: string }; Body: { status: Status } }>("/admin/feedback/:id/status", {
    schema: {
      params: { type: "object", required: ["id"], properties: { id: uuidSchema } },
      body: { type: "object", additionalProperties: false, required: ["status"], properties: { status: filter.status } },
    },
  }, async (request, reply) => {
    const changed = await feedback.setStatus(accountId(request), request.params.id, request.body.status);
    return changed ? { status: request.body.status } : reply.code(404).send({ error: "not_found" });
  });

  app.get<{ Querystring: FeedbackFilter & { locale: Locale } }>("/admin/feedback/export", {
    config: perMinute(10),
    schema: { querystring: { type: "object", additionalProperties: false, properties: { ...filter, locale: { ...locale, default: "en" } } } },
  }, async (request, reply) => {
    const { locale: language, ...wanted } = request.query;
    const file = await feedback.csv(accountId(request), wanted, language);
    if (file === null) return reply.code(404).send({ error: "not_found" });
    return reply.type("text/csv; charset=utf-8").header("Content-Disposition", 'attachment; filename="feedback.csv"').send(file);
  });
};
