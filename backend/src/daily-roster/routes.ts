import type { FastifyInstance } from "fastify";
import type { SessionUser } from "../auth/service.js";
import { calendarDateSchema, isCalendarDate } from "../calendar-date.js";
import { groupFilterSchema, uuidSchema, type ShivirParams } from "../children/params.js";
import type { DailyRoster, MarkInput } from "./service.js";

type Params = ShivirParams & { eventDate: string };
export type RosterOption = { code: string; labels: { en: string; hi: string; hinglish: string }; hidden: boolean };
type Options<Status extends string | null> = {
  path: string;
  roster: DailyRoster<Status>;
  statusSchema: object;
  conflictCode: string;
  catalog?: (shivirId: string) => Promise<RosterOption[]>;
};

const maxBatch = 100;
const params = {
  type: "object",
  required: ["shivirId", "eventDate"],
  properties: { shivirId: uuidSchema, eventDate: calendarDateSchema },
};

export function registerDailyRosterRoutes<Status extends string | null>(
  app: FastifyInstance,
  { path, roster, statusSchema, catalog, conflictCode }: Options<Status>,
) {
  app.get<{ Params: Params; Querystring: { offset?: number; group?: string } }>(path, {
    schema: {
      params,
      querystring: {
        type: "object",
        properties: { offset: { type: "integer", minimum: 0, maximum: 2_147_483_590 }, group: groupFilterSchema },
      },
    },
  }, async (request, reply) => {
    const { shivirId, eventDate } = request.params;
    if (!isCalendarDate(eventDate)) return reply.code(400).send({ error: "invalid_date" });
    const accountId = request.getDecorator<SessionUser>("viewer").id;
    const result = await roster.list(accountId, shivirId, eventDate, request.query.offset ?? 0, request.query.group);
    if (!result) return reply.code(404).send({ error: "not_found" });
    return catalog ? { ...result, catalog: await catalog(shivirId) } : result;
  });

  app.patch<{ Params: Params; Body: { marks: MarkInput<Status>[] } }>(path, {
    bodyLimit: 16_384,
    preValidation: async (request, reply) => {
      const marks = request.body?.marks;
      if (!Array.isArray(marks) || marks.length > maxBatch || marks.some((mark) =>
        typeof mark?.childId !== "string" ||
        (mark.status !== null && typeof mark.status !== "string") ||
        !Number.isInteger(mark.expectedRevision))) {
        return reply.code(400).send({ error: "bad_request" });
      }
    },
    schema: {
      params,
      body: {
        type: "object",
        required: ["marks"],
        properties: {
          marks: {
            type: "array",
            minItems: 1,
            maxItems: maxBatch,
            items: {
              type: "object",
              required: ["childId", "status", "expectedRevision"],
              properties: {
                childId: uuidSchema,
                status: statusSchema,
                expectedRevision: { type: "integer", minimum: 0, maximum: 2_147_483_647 },
              },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const { shivirId, eventDate } = request.params;
    if (!isCalendarDate(eventDate)) return reply.code(400).send({ error: "invalid_date" });
    const marks = request.body.marks.map((mark) => ({ ...mark, childId: mark.childId.toLowerCase() }));
    if (new Set(marks.map(({ childId }) => childId)).size !== marks.length) {
      return reply.code(400).send({ error: "duplicate_child" });
    }

    const accountId = request.getDecorator<SessionUser>("viewer").id;
    const result = await roster.save(accountId, shivirId, eventDate, marks);
    if (result.kind === "not_found") return reply.code(404).send({ error: "not_found" });
    if (result.kind === "invalid_status") return reply.code(400).send({ error: "invalid_tap" });
    if (result.kind === "conflict") return reply.code(409).send({ error: conflictCode, conflicts: result.conflicts });
    return { eventDate, marks: result.marks };
  });
}
