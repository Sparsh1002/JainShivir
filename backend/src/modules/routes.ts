import { getCities, isStateCode } from "@vishivish18/india-states-cities";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { calendarDateSchema, isCalendarDate } from "../calendar-date.js";
import { dashboardRoutes } from "../dashboard/routes.js";
import type { Dashboard } from "../dashboard/service.js";
import { shivirParams, uuidSchema, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import { auditActionCodes, auditAreas, auditOutcomes, auditPageSizes, rememberShivir, skipRecord, type Audit, type AuditQuery } from "../audit/service.js";
import { isCover, maxCoverBytes } from "./covers.js";
import { fileType, maxVideoBytes, youtubeId, type DocumentDetails, type Library } from "./library.js";
import type { Live, LiveAction } from "./live.js";
import type { Locale, QuestionText, QuizText, Translations } from "./languages.js";
import { personalKinds, type NoticeDraft, type Notices, type PersonalKind } from "./notices.js";
import { maxQuizExportDays, type FileKind, type QuizExport } from "./quiz-export.js";
import { boardSorts, periods, type BoardQuery, type Standings } from "./standings.js";
import type { QuestionDraft, QuizAction, QuizDraft, Quizzes } from "./quizzes.js";
import { isPushEndpoint, type Reminders, type Subscription } from "./reminders.js";
import type { ShivirAdmin, ShivirDetails } from "./shivirs.js";

export type Modules = {
  shivirAdmin: ShivirAdmin; library: Library; quizzes: Quizzes; quizExport: QuizExport; standings: Standings; notices: Notices; live: Live; reminders?: Reminders; audit?: Audit;
  dashboard?: Dashboard;
};
type IdParams = { id: string };
const oneId = uuidSchema.pattern.slice(1, -1);

const params = { type: "object", required: ["id"], properties: { id: uuidSchema } };
const accountId = (request: FastifyRequest) => request.getDecorator<SessionUser>("viewer").id;
const text = (maxLength: number, minLength = 1) => ({ type: "string", minLength, maxLength });
const body = (properties: Record<string, object>, optional: string[] = []) => ({
  type: "object", additionalProperties: false, properties, required: Object.keys(properties).filter((key) => !optional.includes(key)),
});
const nullable = (schema: object) => ({ anyOf: [schema, { type: "null" }] });

// Returns null when nothing readable is left. Line breaks survive only in multi-line fields.
export function cleanText(value: string, multiline = false) {
  const cleaned = value.normalize("NFC").replace(multiline ? /[^\S\n]+/gu : /\s+/gu, " ").trim();
  return cleaned && !/[\u0000-\u0009\u000b-\u001f\u007f]/u.test(cleaned) ? cleaned : null;
}

const detailsFields = {
  name: text(120), place: nullable(text(120)), startsOn: nullable(calendarDateSchema), endsOn: nullable(calendarDateSchema),
  state: nullable({ type: "string", pattern: "^[A-Z]{2}$" }), city: nullable(text(100)),
};
function readDetails(input: ShivirDetails): ShivirDetails | null {
  const name = cleanText(input.name);
  const place = input.place && cleanText(input.place);
  const datesValid = [input.startsOn, input.endsOn].every((date) => date === null || isCalendarDate(date))
    && (!input.endsOn || Boolean(input.startsOn && input.endsOn >= input.startsOn));
  const { state = null, city = null } = input;
  // A city of that state, or neither.
  const locationValid = state === null || city === null ? state === city : isStateCode(state) && getCities(state).includes(city);
  return name && datesValid && locationValid ? { ...input, name, place: place || null } : null;
}

const dateTime = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d{1,3})?)?(Z|[+-]\\d{2}:\\d{2})$" };
const locales = ["en", "hi", "hinglish"];
const inOtherLanguages = (schema: object) => ({
  type: "object", additionalProperties: false, default: {}, properties: Object.fromEntries(locales.map((locale) => [locale, schema])),
});
const quizFields = {
  language: { enum: locales, default: "en" },
  translations: inOtherLanguages(body({ title: text(120, 0), description: text(600, 0) })),
  mode: { enum: ["scheduled", "live"] }, title: text(120), description: text(600, 0), audience: { enum: ["code", "everyone"] },
  opensAt: dateTime, closesAt: nullable(dateTime), secondsPerQuestion: { type: "integer", minimum: 5, maximum: 120 },
  totalSeconds: { type: ["integer", "null"], minimum: 60, maximum: 10_800, default: null }, joinMinutes: { type: ["integer", "null"], minimum: 1, maximum: 1440, default: null },
  passPercent: { type: ["integer", "null"], minimum: 1, maximum: 100, default: null },
  shuffleQuestions: { type: "boolean", default: false }, shuffleOptions: { type: "boolean", default: true },
  showScore: { type: "boolean", default: false }, leaderboard: { enum: ["all", "top", "off"], default: "all" },
  revealAnswers: { enum: ["closed", "finished", "each"], default: "closed" }, pointsMode: { enum: ["speed", "equal"], default: "speed" },
  wrongPoints: { type: "integer", minimum: 0, maximum: 100, default: 0 }, finalDouble: { type: "boolean", default: false },
  maxAttempts: { type: "integer", minimum: 1, maximum: 3, default: 1 },
  elimination: { enum: ["off", "wrong", "lowest"], default: "off" }, roundQuestions: { type: "integer", minimum: 1, maximum: 10, default: 3 }, outPercent: { type: "integer", minimum: 5, maximum: 50, default: 20 },
  autoNextSeconds: { type: ["integer", "null"], minimum: 5, maximum: 60, default: null }, lateJoin: { type: "boolean", default: false }, together: { type: "boolean", default: false },
  remindMinutes: { type: ["integer", "null"], minimum: 5, maximum: 1440, default: 10 },
  questions: {
    type: "array", maxItems: 100,
    items: body({
      prompt: text(400), options: { type: "array", minItems: 2, maxItems: 4, items: text(160) },
      correctOption: { type: "integer", minimum: 0, maximum: 3 }, explanation: text(600, 0),
      seconds: { type: ["integer", "null"], minimum: 5, maximum: 120, default: null },
      translations: inOtherLanguages(body({
        prompt: text(400, 0), options: { type: "array", minItems: 2, maxItems: 4, items: text(160, 0) }, explanation: text(600, 0),
      })),
    }, ["translations", "seconds"]),
  },
};
const optionalQuizFields = ["language", "translations", "totalSeconds", "joinMinutes", "passPercent", "shuffleQuestions", "shuffleOptions", "showScore", "leaderboard",
  "revealAnswers", "pointsMode", "wrongPoints", "finalDouble", "maxAttempts", "elimination", "roundQuestions", "outPercent", "autoNextSeconds", "lateJoin", "together", "remindMinutes"];
// Settings that work against each other are refused here too, not only left out of the form.
export function settingsClash(draft: QuizDraft) {
  const { mode, elimination } = draft;
  if (mode === "live") {
    // Everybody plays the same question at the same time, and sees its answer right after.
    return draft.totalSeconds !== null || draft.joinMinutes !== null || draft.maxAttempts > 1 || draft.shuffleQuestions
      // A shared goal and people going out do not fit together.
      || (draft.together && elimination !== "off");
  }
  return elimination !== "off" || draft.lateJoin || draft.together || draft.autoNextSeconds !== null
    // Trying again after seeing the answers would prove nothing.
    || (draft.revealAnswers === "each" && draft.maxAttempts > 1)
    // With one clock for everything there is no time per question to be fast in.
    || (draft.totalSeconds !== null && draft.pointsMode === "speed")
    || (draft.joinMinutes !== null && draft.closesAt !== null && Date.parse(draft.opensAt) + draft.joinMinutes * 60_000 >= Date.parse(draft.closesAt));
}
const documentFields = {
  title: text(160), description: { ...text(600, 0), default: "" },
  language: { enum: ["en", "hi", "gu", "pra", "sa"] }, category: { enum: ["sutra", "stavan", "story", "lesson", "other"] },
};

function readRange(header: string | undefined) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || !(match[1] || match[2])) return undefined;
  return match[1] ? { start: Number(match[1]), end: match[2] ? Number(match[2]) : null } : { start: -Number(match[2]), end: null };
}

// Drops the language the quiz is already written in, and languages with nothing typed yet.
function readTranslations<T>(input: Translations<T>, language: Locale, read: (value: T) => T | null): Translations<T> {
  return Object.fromEntries(Object.entries(input).flatMap(([locale, value]) => {
    const cleaned = locale === language ? null : read(value as T);
    return cleaned ? [[locale, cleaned]] : [];
  }));
}
function readQuizText(input: QuizText): QuizText | null {
  const title = cleanText(input.title) ?? "";
  const description = cleanText(input.description, true) ?? "";
  return title || description ? { title, description } : null;
}
function readQuestionText(input: QuestionText): QuestionText | null {
  const translated = {
    prompt: cleanText(input.prompt, true) ?? "", options: input.options.map((option) => cleanText(option) ?? ""), explanation: cleanText(input.explanation, true) ?? "",
  };
  return translated.prompt || translated.explanation || translated.options.some(Boolean) ? translated : null;
}
function readDraft(input: QuizDraft): QuizDraft | null {
  const title = cleanText(input.title);
  const opensAt = Date.parse(input.opensAt);
  const closesAt = input.closesAt === null ? null : Date.parse(input.closesAt);
  const timesValid = !Number.isNaN(opensAt) && (input.mode === "live" ? closesAt === null : closesAt !== null && closesAt > opensAt);
  if (!title || !timesValid || settingsClash(input)) return null;
  const questions: QuestionDraft[] = [];
  for (const question of input.questions) {
    const prompt = cleanText(question.prompt, true);
    const options = question.options.map((option) => cleanText(option));
    if (!prompt || options.some((option) => !option) || new Set(options).size !== options.length
      || question.correctOption >= options.length
      || Object.values(question.translations).some((translated) => translated.options.length !== options.length)) return null;
    questions.push({
      prompt, options: options as string[], correctOption: question.correctOption, explanation: cleanText(question.explanation, true) ?? "",
      seconds: question.seconds === input.secondsPerQuestion ? null : question.seconds,
      translations: readTranslations(question.translations, input.language, readQuestionText),
    });
  }
  return {
    ...input, title, description: cleanText(input.description, true) ?? "", questions,
    ...(input.mode === "live" && { revealAnswers: "closed" }),
    translations: readTranslations(input.translations, input.language, readQuizText),
  };
}

export const moduleRoutes: FastifyPluginAsync<Modules> = async (app, { shivirAdmin, library, quizzes, quizExport, standings, notices, live, reminders, audit, dashboard }) => {
  if (dashboard) app.register(dashboardRoutes, { dashboard });
  // Shivir lifecycle
  app.get("/admin/shivir-details", (request) => shivirAdmin.list(accountId(request)));
  app.post<{ Body: ShivirDetails & { managerId?: string } }>("/admin/shivir-details", {
    bodyLimit: 2048, schema: { body: body({ ...detailsFields, managerId: uuidSchema }, ["state", "city", "managerId"]) },
  }, async (request, reply) => {
    const { managerId, ...input } = request.body;
    const details = readDetails(input);
    if (!details) return reply.code(400).send({ error: "invalid_details" });
    const created = await shivirAdmin.create(accountId(request), details, managerId);
    return "id" in created ? reply.code(201).send(created) : reply.code(created.error === "not_found" ? 404 : 400).send(created);
  });
  app.patch<{ Params: ShivirParams; Body: ShivirDetails }>("/admin/shivir-details/:shivirId", {
    bodyLimit: 2048, schema: { params: shivirParams, body: body(detailsFields, ["state", "city"]) },
  }, async (request, reply) => {
    const details = readDetails(request.body);
    if (!details) return reply.code(400).send({ error: "invalid_details" });
    const saved = await shivirAdmin.edit(accountId(request), request.params.shivirId, details);
    return saved ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Params: ShivirParams; Body: { archived: boolean } }>("/admin/shivir-details/:shivirId/archive", {
    schema: { params: shivirParams, body: body({ archived: { type: "boolean" } }) },
  }, async (request, reply) => {
    const saved = await shivirAdmin.setArchived(accountId(request), request.params.shivirId, request.body.archived);
    return saved ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });

  // Library. Details travel in the query so the file can be the whole request body.
  app.addContentTypeParser(["application/pdf", "video/mp4", "video/webm"], { parseAs: "buffer", bodyLimit: maxVideoBytes }, (_request, content, done) => done(null, content));
  app.get("/library", (request) => library.list(accountId(request)));
  app.post<{ Querystring: DocumentDetails & ShivirParams; Body: Buffer }>("/library", {
    bodyLimit: maxVideoBytes, config: perMinute(10),
    schema: { querystring: { type: "object", required: ["shivirId", "title", "language", "category"], properties: { shivirId: uuidSchema, ...documentFields } } },
  }, async (request, reply) => {
    const { shivirId, language, category } = request.query;
    const title = cleanText(request.query.title);
    const type = Buffer.isBuffer(request.body) ? fileType(request.body) : null;
    if (!title || !type) return reply.code(400).send({ error: "invalid_file" });
    const description = cleanText(request.query.description, true) ?? "";
    const id = await library.upload(accountId(request), shivirId, { title, description, language, category }, { content: request.body, type });
    return id ? reply.code(201).send({ id }) : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Body: DocumentDetails & ShivirParams & { link: string } }>("/library/youtube", {
    bodyLimit: 8192, config: perMinute(20), schema: { body: body({ shivirId: uuidSchema, link: text(300), ...documentFields }, ["description"]) },
  }, async (request, reply) => {
    const { shivirId, language, category, link } = request.body;
    const title = cleanText(request.body.title);
    const videoId = youtubeId(link);
    if (!title || !videoId) return reply.code(400).send({ error: "invalid_link" });
    const description = cleanText(request.body.description, true) ?? "";
    const id = await library.upload(accountId(request), shivirId, { title, description, language, category }, { videoId });
    return id ? reply.code(201).send({ id }) : reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Querystring: { ids: string } }>("/library/open", {
    schema: { querystring: { type: "object", required: ["ids"], properties: { ids: { type: "string", pattern: `^${oneId}(?:,${oneId}){0,99}$` } } } },
  }, async (request) => ({ ids: await library.stillOpen(accountId(request), request.query.ids.split(",")) }));
  app.addContentTypeParser("image/jpeg", { parseAs: "buffer", bodyLimit: maxCoverBytes }, (_request, content, done) => done(null, content));
  app.post<{ Params: IdParams; Body: Buffer }>("/library/:id/cover", { bodyLimit: maxCoverBytes, config: perMinute(30), schema: { params } }, async (request, reply) => {
    if (!Buffer.isBuffer(request.body) || !isCover(request.body)) return reply.code(400).send({ error: "invalid_cover" });
    const cover = await library.saveCover(accountId(request), request.params.id, request.body);
    return cover ? { cover } : reply.code(404).send({ error: "not_found" });
  });
  // The browser may keep a cover but must ask every time, so someone who lost access, or another account on this phone, never gets it.
  app.get<{ Params: IdParams }>("/library/:id/cover", { schema: { params } }, async (request, reply) => {
    const cover = await library.cover(accountId(request), request.params.id);
    if (!cover) return reply.code(404).send({ error: "not_found" });
    const tag = `"${cover.version}"`;
    reply.header("Cache-Control", "private, no-cache").header("Vary", "Cookie, Origin").header("ETag", tag);
    if (request.headers["if-none-match"] === tag) return reply.code(304).send();
    return reply.type("image/jpeg").header("Content-Disposition", "inline").send(cover.content);
  });
  app.get<{ Params: IdParams }>("/library/:id/file", { schema: { params } }, async (request, reply) => {
    const range = readRange(request.headers.range);
    const file = await library.file(accountId(request), request.params.id, range);
    if (!file) return reply.code(404).send({ error: "not_found" });
    reply.header("Accept-Ranges", "bytes");
    if (!file.content) return reply.code(416).header("Content-Range", `bytes */${file.size}`).send();
    if (range) reply.code(206).header("Content-Range", `bytes ${file.start}-${file.end}/${file.size}`);
    return reply.type(file.type).header("Content-Disposition", "inline").send(file.content);
  });
  app.post<{ Params: IdParams; Body: { published: boolean } }>("/library/:id/publish", {
    schema: { params, body: body({ published: { type: "boolean" } }) },
  }, async (request, reply) => {
    const saved = await library.setPublished(accountId(request), request.params.id, request.body.published);
    return saved ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Params: IdParams }>("/library/:id/remove", { schema: { params } }, async (request, reply) => {
    const removed = await library.remove(accountId(request), request.params.id);
    if (!removed) return reply.code(404).send({ error: "not_found" });
    rememberShivir(request, removed.shivirId);
    return reply.code(204).send();
  });

  // Quiz staff
  app.get("/quiz-admin", (request) => quizzes.manageable(accountId(request)));
  app.post<{ Body: QuizDraft }>("/quiz-admin", {
    bodyLimit: 768 * 1024, config: perMinute(30), schema: { body: body(quizFields, optionalQuizFields) },
  }, async (request, reply) => {
    const draft = readDraft(request.body);
    if (!draft) return reply.code(400).send({ error: "invalid_quiz" });
    const saved = await quizzes.create(accountId(request), draft);
    return saved ? reply.code(201).send(saved) : reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Params: IdParams }>("/quiz-admin/:id", { schema: { params } }, async (request, reply) => {
    const quiz = await quizzes.draft(accountId(request), request.params.id);
    return quiz ?? reply.code(404).send({ error: "not_found" });
  });
  app.patch<{ Params: IdParams; Body: QuizDraft & { revision: number } }>("/quiz-admin/:id", {
    bodyLimit: 768 * 1024, config: perMinute(30),
    schema: { params, body: body({ revision: { type: "integer", minimum: 1 }, ...quizFields }, optionalQuizFields) },
  }, async (request, reply) => {
    const { revision, ...input } = request.body;
    const draft = readDraft(input);
    if (!draft) return reply.code(400).send({ error: "invalid_quiz" });
    const result = await quizzes.update(accountId(request), request.params.id, revision, draft);
    if (result.kind === "saved") return { revision: result.revision };
    return reply.code(result.kind === "changed" ? 409 : 404).send({ error: result.kind });
  });
  app.post<{ Params: IdParams; Body: { action: QuizAction } }>("/quiz-admin/:id/status", {
    schema: { params, body: body({ action: { enum: ["publish", "unpublish", "cancel"] } }) },
  }, async (request, reply) => {
    const result = await quizzes.changeStatus(accountId(request), request.params.id, request.body.action);
    return result === "saved" ? reply.code(204).send() : reply.code(result === "not_ready" ? 409 : 404).send({ error: result });
  });
  app.get<{ Params: IdParams }>("/quiz-admin/:id/results", { schema: { params } }, async (request, reply) => {
    const results = await quizzes.results(accountId(request), request.params.id);
    return results ?? reply.code(404).send({ error: "not_found" });
  });

  const fileFields = { format: { type: "string", enum: ["csv", "xlsx"], default: "csv" }, locale: { type: "string", enum: locales, default: "en" } };
  const fileTypes = { csv: "text/csv; charset=utf-8", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
  app.get<{ Params: IdParams; Querystring: { format: FileKind; locale: Locale } }>("/quiz-admin/:id/export", {
    config: perMinute(20), schema: { params, querystring: { type: "object", additionalProperties: false, properties: fileFields } },
  }, async (request, reply) => {
    const { format, locale } = request.query;
    const file = await quizExport.one(accountId(request), request.params.id, format, locale);
    if (!file) return reply.code(404).send({ error: "not_found" });
    const name = encodeURIComponent(`${file.title}.${format}`.replace(/[\\/:*?"<>|]/g, " ")).replace(/['()*]/g, escape);
    return reply.type(fileTypes[format]).header("Content-Disposition", `attachment; filename="quiz-results.${format}"; filename*=UTF-8''${name}`).send(file.content);
  });
  app.get<{ Querystring: { from: string; to: string; format: FileKind; locale: Locale } }>("/quiz-admin/export", {
    config: perMinute(6),
    schema: { querystring: { type: "object", additionalProperties: false, required: ["from", "to"], properties: { from: calendarDateSchema, to: calendarDateSchema, ...fileFields } } },
  }, async (request, reply) => {
    const { from, to, format, locale } = request.query;
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (!isCalendarDate(from) || !isCalendarDate(to) || !(days >= 1 && days <= maxQuizExportDays)) return reply.code(400).send({ error: "invalid_range" });
    const file = await quizExport.period(accountId(request), from, to, format, locale);
    if (file.kind === "empty") return reply.code(409).send({ error: "no_records" });
    if (file.kind === "too_many") return reply.code(413).send({ error: "too_many" });
    return reply.type(fileTypes[format]).header("Content-Disposition", `attachment; filename="quizzes-${from}-${to}.${format}"`).send(file.content);
  });

  // Quiz players
  app.get("/quizzes/mine", async (request) => ({ quizzes: await standings.mine(accountId(request)) }));
  app.get<{ Querystring: BoardQuery }>("/leaderboard", {
    config: perMinute(120),
    schema: {
      querystring: {
        type: "object", additionalProperties: false,
        properties: {
          period: { type: "string", enum: periods, default: "week" }, sort: { type: "string", enum: boardSorts, default: "points" },
          mode: { type: "string", enum: ["all", "live", "scheduled"], default: "all" },
          page: { type: "integer", minimum: 1, maximum: 10_000, default: 1 }, size: { type: "integer", minimum: 5, maximum: 50, default: 20 },
        },
      },
    },
  }, (request) => standings.leaderboard(accountId(request), request.query));
  app.post<{ Body: { visible: boolean } }>("/leaderboard/visibility", { schema: { body: body({ visible: { type: "boolean" } }) } }, async (request, reply) => {
    await standings.setVisible(accountId(request), request.body.visible);
    return reply.code(204).send();
  });
  app.get("/quizzes", async (request) => ({ quizzes: await quizzes.available(accountId(request)) }));
  app.get<{ Params: IdParams }>("/quizzes/:id/lobby", { schema: { params } }, async (request, reply) => {
    const lobby = await quizzes.lobby(accountId(request), request.params.id);
    return lobby ?? reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Params: IdParams }>("/quizzes/:id/warm-up", { config: perMinute(30), schema: { params } }, async (request) => ({ questions: await quizzes.warmUp(request.params.id) }));
  app.post<{ Params: IdParams; Body: { registered: boolean } }>("/quizzes/:id/register", {
    config: perMinute(40), schema: { params, body: body({ registered: { type: "boolean" } }) },
  }, async (request, reply) => {
    const saved = await quizzes.register(accountId(request), request.params.id, request.body.registered);
    return saved ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Params: IdParams; Querystring: { again?: boolean } }>("/quizzes/:id/start", {
    config: perMinute(30), schema: { params, querystring: { type: "object", additionalProperties: false, properties: { again: { type: "boolean" } } } },
  }, async (request, reply) => {
    const result = await quizzes.attempt(accountId(request), request.params.id, true, request.query.again);
    return result.kind === "attempt" ? result.attempt : reply.code(result.kind === "not_found" ? 404 : 409).send({ error: result.kind });
  });
  app.get<{ Params: IdParams }>("/quizzes/:id/attempt", { schema: { params } }, async (request, reply) => {
    const result = await quizzes.attempt(accountId(request), request.params.id, false);
    return result.kind === "attempt" ? result.attempt : reply.code(result.kind === "not_found" ? 404 : 409).send({ error: result.kind });
  });
  const answerBody = body({ questionId: uuidSchema, option: { type: "integer", minimum: 0, maximum: 3 } });
  app.post<{ Params: IdParams; Body: { questionId: string; option: number } }>("/quizzes/:id/answer", {
    config: perMinute(90), schema: { params, body: answerBody },
  }, async (request, reply) => {
    const result = await quizzes.answer(accountId(request), request.params.id, request.body.questionId, request.body.option);
    return result.kind === "attempt" ? result.attempt : reply.code(result.kind === "not_found" ? 404 : 409).send({ error: result.kind });
  });
  app.post<{ Params: IdParams; Body: { questionId: string } }>("/quizzes/:id/next", {
    config: perMinute(90), schema: { params, body: body({ questionId: uuidSchema }) },
  }, async (request, reply) => {
    const result = await quizzes.next(accountId(request), request.params.id, request.body.questionId);
    return result.kind === "attempt" ? result.attempt : reply.code(result.kind === "not_found" ? 404 : 409).send({ error: result.kind });
  });
  app.get<{ Params: IdParams }>("/quizzes/:id/review", { schema: { params } }, async (request, reply) => {
    const result = await quizzes.review(accountId(request), request.params.id);
    return result.kind === "review" ? result.review : reply.code(result.kind === "not_released" ? 409 : 404).send({ error: result.kind });
  });

  // Live quiz
  const streams = new Set<() => void>();
  app.addHook("preClose", async () => {
    for (const end of streams) end();
    live.close();
  });
  app.post<{ Body: { quizId: string; takeOver?: boolean } }>("/live", {
    schema: { body: body({ quizId: uuidSchema, takeOver: { type: "boolean" } }, ["takeOver"]) },
  }, async (request, reply) => {
    const result = await live.open(accountId(request), request.body.quizId, request.body.takeOver);
    if (!result) return reply.code(404).send({ error: "not_found" });
    return result.kind === "opened" ? reply.code(201).send({ id: result.id }) : reply.code(409).send({ error: result.kind });
  });
  // Six letters and digits from a set of 31. Tries are few, so guessing one takes longer than any quiz lasts.
  app.post<{ Body: { code: string } }>("/live/join", {
    config: perMinute(10), schema: { body: body({ code: text(20, 6) }) },
  }, async (request, reply) => {
    // Pasted from a message: small letters, spaces, and dashes are fine.
    const code = request.body.code.normalize("NFKC").replace(/[\s-]/g, "").toUpperCase();
    if (!/^[0-9A-Z]{6}$/.test(code)) return reply.code(404).send({ error: "not_found" });
    const result = await live.join(accountId(request), code);
    if (result.kind === "joined") return { id: result.id };
    if (result.kind === "waiting") return { quizId: result.quizId };
    return reply.code({ started: 409, full: 409, ended: 410, removed: 403, not_found: 404 }[result.kind]).send({ error: result.kind });
  });
  app.post<{ Params: IdParams; Body: { playerId: string } }>("/live/:id/remove", {
    schema: { params, body: body({ playerId: uuidSchema }) },
  }, async (request, reply) => {
    const removed = await live.removePlayer(accountId(request), request.params.id, request.body.playerId);
    return removed ? reply.code(204).send() : reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Params: IdParams }>("/live/:id", { schema: { params } }, async (request, reply) => {
    const view = await live.view(accountId(request), request.params.id);
    return view ?? reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Params: IdParams }>("/live/:id/recap", { schema: { params } }, async (request, reply) => {
    const recap = await live.recap(accountId(request), request.params.id);
    return recap ?? reply.code(404).send({ error: "not_found" });
  });
  app.get<{ Params: IdParams }>("/live/:id/events", { schema: { params } }, async (request, reply) => {
    const { raw } = reply;
    let opened = false;
    const queued: string[] = [];
    const write = (chunk: string) => {
      if (!opened) queued.push(chunk);
      // A phone that stopped reading gets dropped and reconnects to the newest state.
      else if (raw.writableLength > 256 * 1024) raw.destroy();
      else raw.write(chunk);
    };
    const leave = await live.subscribe(accountId(request), request.params.id, (state) => write(`data: ${JSON.stringify(state)}\n\n`));
    if (!leave) return reply.code(404).send({ error: "not_found" });
    const heartbeat = setInterval(() => write(": keep-alive\n\n"), 20_000);
    const end = () => {
      clearInterval(heartbeat);
      streams.delete(end);
      leave();
      raw.end();
    };
    streams.add(end);
    raw.on("close", end);
    reply.hijack();
    raw.writeHead(200, {
      ...reply.getHeaders() as Record<string, string>, "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no", Connection: "close",
    });
    raw.write("retry: 1500\n\n");
    opened = true;
    for (const chunk of queued) raw.write(chunk);
  });
  app.post<{ Params: IdParams; Body: { action: LiveAction; version: number } }>("/live/:id/control", {
    schema: { params, body: body({ action: { enum: ["start", "delay", "reveal", "next", "hold", "finish", "cancel"] }, version: { type: "integer", minimum: 1 } }) },
  }, async (request, reply) => {
    const result = await live.control(accountId(request), request.params.id, request.body.action, request.body.version);
    return result === "saved" ? reply.code(204).send() : reply.code(result === "changed" ? 409 : 404).send({ error: result });
  });
  app.post<{ Params: IdParams; Body: { questionId: string; option: number } }>("/live/:id/answer", {
    config: perMinute(60), schema: { params, body: answerBody },
  }, async (request, reply) => {
    const option = await live.answer(accountId(request), request.params.id, request.body.questionId, request.body.option);
    return option === null ? reply.code(409).send({ error: "closed" }) : { option };
  });

  // Notices
  app.get("/notices", (request) => notices.list(accountId(request)));
  app.post<{ Body: NoticeDraft & { shivirId: string | null } }>("/notices", {
    bodyLimit: 8192, config: perMinute(20),
    schema: {
      body: body({
        shivirId: nullable(uuidSchema), kind: { enum: ["info", "event", "urgent"] }, title: text(120), body: text(1000, 0),
        eventAt: nullable(dateTime), publishAt: nullable(dateTime),
      }),
    },
  }, async (request, reply) => {
    const { shivirId, kind, eventAt, publishAt } = request.body;
    const title = cleanText(request.body.title);
    const [event, publish] = [eventAt, publishAt].map((value) => value === null ? null : Date.parse(value));
    const year = 366 * 86_400_000;
    if (!title || (kind === "event") !== (event !== null) || [event, publish].some((value) => value !== null && !(value > Date.now() - 86_400_000 && value < Date.now() + year))
      || (event !== null && publish !== null && publish > event)) return reply.code(400).send({ error: "invalid_notice" });
    const id = await notices.post(accountId(request), shivirId, { kind, title, body: cleanText(request.body.body, true) ?? "", eventAt, publishAt });
    return id ? reply.code(201).send({ id }) : reply.code(404).send({ error: "not_found" });
  });
  app.post<{ Params: IdParams }>("/notices/:id/remove", { schema: { params } }, async (request, reply) => {
    const removed = await notices.remove(accountId(request), request.params.id);
    if (!removed) return reply.code(404).send({ error: "not_found" });
    rememberShivir(request, removed.shivirId);
    return reply.code(204).send();
  });
  app.get("/reminders/personal", async (request) => ({ reminders: await notices.personal(accountId(request)) }));
  app.post<{ Body: { kind: PersonalKind; minute: number | null; timezone: string } }>("/reminders/personal", {
    config: perMinute(30),
    schema: { body: body({ kind: { enum: personalKinds }, minute: { type: ["integer", "null"], minimum: 0, maximum: 1439 }, timezone: text(64) }) },
  }, async (request, reply) => {
    const { kind, minute, timezone } = request.body;
    return await notices.setPersonal(accountId(request), kind, minute, timezone) ? reply.code(204).send() : reply.code(400).send({ error: "invalid_timezone" });
  });

  // Activity log
  if (audit) app.get<{ Querystring: AuditQuery }>("/admin/activity", {
    config: perMinute(120),
    schema: {
      querystring: {
        type: "object",
        properties: {
          page: { type: "integer", minimum: 1, maximum: 1_000_000, default: 1 },
          pageSize: { type: "integer", enum: auditPageSizes, default: 25 },
          q: { type: "string", maxLength: 100 },
          area: { enum: auditAreas },
          action: { enum: auditActionCodes },
          outcome: { enum: auditOutcomes },
          from: calendarDateSchema,
          to: calendarDateSchema,
          until: { type: "string", pattern: "^[0-9]{1,18}$" },
        },
      },
    },
  }, async (request, reply) => {
    const { q, from, to } = request.query;
    if (q?.includes("\0") || [from, to].some((day) => day !== undefined && !isCalendarDate(day)) || (from && to && from > to)) {
      return reply.code(400).send({ error: "bad_request" });
    }
    await audit.flush();
    return await audit.list(accountId(request), request.query) ?? reply.code(404).send({ error: "not_found" });
  });

  // Reminders
  app.get("/reminders", async () => ({ publicKey: reminders?.publicKey ?? null }));
  if (reminders) {
    app.post<{ Body: Subscription }>("/reminders/subscribe", {
      bodyLimit: 4096, config: perMinute(20),
      schema: { body: body({ endpoint: text(2048), p256dh: text(200), auth: text(100), locale: { enum: ["en", "hi", "hinglish"] } }) },
    }, async (request, reply) => {
      if (!isPushEndpoint(request.body.endpoint)) return reply.code(400).send({ error: "invalid_endpoint" });
      if (!await reminders.subscribe(accountId(request), request.body)) skipRecord(request);
      return reply.code(204).send();
    });
    app.post<{ Body: { endpoint: string } }>("/reminders/unsubscribe", {
      bodyLimit: 4096, schema: { body: body({ endpoint: text(2048) }) },
    }, async (request, reply) => {
      if (!await reminders.unsubscribe(accountId(request), request.body.endpoint)) skipRecord(request);
      return reply.code(204).send();
    });
  }
};
