import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { normalizePhone } from "../auth/phone.js";
import { removeOlder } from "../logs/service.js";

// The parts of the app, and the actions that belong to each. The area filter and column of the log come from here.
const areaActions = {
  sign_in: ["sign_in", "sign_in_failed", "sign_up", "sign_out", "sign_out_others", "code_request"],
  account: ["profile_edit", "photo_change", "account_delete", "phone_link", "contact_change", "reminder_change", "reminder_subscribe", "reminder_unsubscribe", "leaderboard_change"],
  people: ["staff_change", "shivir_admin_granted", "super_admin_granted", "organizer_granted", "team_list", "people_search"],
  shivir: ["shivir_add", "shivir_edit", "shivir_archive", "shivir_contact", "dashboard_open"],
  children: ["child_add", "child_edit", "child_photo", "child_phone", "child_link", "child_unlink", "child_old_links", "child_refuse", "children_list", "child_open",
    "parent_invite", "parent_claim", "group_add", "group_edit", "group_remove", "group_assign"],
  attendance: ["attendance_save", "tap_save", "tap_type_add", "tap_type_edit", "tap_type_remove", "absence_notices", "roster_export"],
  programme: ["programme_add", "programme_edit", "programme_remove", "programme_copy"],
  library: ["library_add", "library_publish", "library_remove", "library_open"],
  quizzes: ["quiz_add", "quiz_edit", "quiz_status", "quiz_results", "quiz_export", "quiz_suggest", "quiz_translate", "quiz_register", "quiz_start",
    "live_open", "live_join", "live_remove", "live_control"],
  notices: ["notice_add", "notice_remove"],
  ai: ["ask", "practice", "practice_finish", "memory_save", "memory_forget"],
  feedback: ["feedback_send", "feedback_status", "feedback_export", "feedback_list"],
  other: ["activity_open"],
};
export type AuditArea = keyof typeof areaActions;
export const auditAreas = Object.keys(areaActions) as AuditArea[];
const actionAreas = new Map(auditAreas.flatMap((area) => areaActions[area].map((code) => [code, area] as const)));
export const areaOf = (action: string): AuditArea => actionAreas.get(action) ?? "other";
export const auditActionCodes = [...actionAreas.keys()];

export const auditOutcomes = ["success", "denied", "failed"] as const;
export type AuditOutcome = (typeof auditOutcomes)[number];
export const auditPageSizes = [10, 25, 50, 100];
export type AuditQuery = {
  page?: number; pageSize?: number; q?: string; area?: AuditArea; action?: string; outcome?: AuditOutcome; from?: string; to?: string; until?: string;
};

type AuditEvent = {
  accountId: string | null; action: string; shivirId: string | null; subjectId: string | null; requestId?: string; at: Date;
  outcome?: AuditOutcome; detail?: string | null;
  // Only held in memory, to find the account whose role changed. Never saved.
  targetEmail?: string | null; targetPhone?: string | null;
};
type AuditRow = {
  id: string; at: Date; action: string; outcome: AuditOutcome; detail: string | null; requestId: string | null;
  name: string | null; avatar: unknown; shivirName: string | null; target: string | null;
};

// Every request that changes something has a name here. A test fails when a new route is missing.
// null means it is machine traffic: it happens every few seconds, or repeats what is already written.
export const auditActions: Record<string, string | null> = {
  "POST /auth/otp/verify": "sign_in",
  "POST /auth/registration/profile": "sign_up",
  "POST /auth/sign-out": "sign_out",
  "POST /auth/sign-out-others": "sign_out_others",
  "POST /auth/phone/link/verify": "phone_link",
  "POST /auth/contact/verify": "contact_change",
  // Without a session only a few are written, with no email address or phone number.
  "POST /auth/otp/start": "code_request",
  "POST /auth/phone/otp/start": "code_request",
  "POST /auth/phone/link/start": "code_request",
  "POST /auth/contact/start": "code_request",
  "POST /auth/registration/start": "code_request",
  "POST /auth/registration/contact/start": "code_request",
  "POST /shivirs/:shivirId/children": "child_add",
  // What was changed, from what to what, is written with the change: children/access.ts.
  "PATCH /shivirs/:shivirId/children/:childId": "child_edit",
  "PATCH /parent/shivirs/:shivirId/children/:childId/details": "child_edit",
  "POST /shivirs/:shivirId/children/:childId/photo": "child_photo",
  "POST /shivirs/:shivirId/children/:childId/photo/remove": "child_photo",
  "PATCH /shivirs/:shivirId/children/:childId/parent-phone": "child_phone",
  // The links themselves, child_link and child_unlink, are written with the change: parent-links/phone-access.ts.
  "POST /shivirs/:shivirId/children/:childId/old-links/remove": "child_old_links",
  "POST /parent/shivirs/:shivirId/children/:childId/not-mine": "child_refuse",
  "POST /shivirs/:shivirId/contact": "shivir_contact",
  "PATCH /shivirs/:shivirId/attendance/:eventDate": "attendance_save",
  "PATCH /shivirs/:shivirId/tap/:eventDate": "tap_save",
  "GET /shivirs/:shivirId/roster-export": "roster_export",
  "POST /shivirs/:shivirId/groups": "group_add",
  "PATCH /shivirs/:shivirId/groups/:id": "group_edit",
  "POST /shivirs/:shivirId/groups/:id/remove": "group_remove",
  "POST /shivirs/:shivirId/child-groups": "group_assign",
  "POST /shivirs/:shivirId/tap-types": "tap_type_add",
  "PATCH /shivirs/:shivirId/tap-types/:code": "tap_type_edit",
  "POST /shivirs/:shivirId/tap-types/:code/hidden": "tap_type_edit",
  "POST /shivirs/:shivirId/tap-types/:code/remove": "tap_type_remove",
  "POST /shivirs/:shivirId/absence-notices": "absence_notices",
  "POST /shivirs/:shivirId/programme": "programme_add",
  "PATCH /programme/:id": "programme_edit",
  "POST /programme/:id/remove": "programme_remove",
  "POST /shivirs/:shivirId/programme/:eventDate/copy": "programme_copy",
  "POST /admin/shivirs/:shivirId/staff-roles": "staff_change",
  "POST /admin/platform-roles": "staff_change",
  "POST /admin/shivir-details": "shivir_add",
  "PATCH /admin/shivir-details/:shivirId": "shivir_edit",
  "POST /admin/shivir-details/:shivirId/archive": "shivir_archive",
  "POST /library": "library_add",
  "POST /library/youtube": "library_add",
  "POST /library/:id/publish": "library_publish",
  "POST /library/:id/remove": "library_remove",
  "GET /library/:id/file": "library_open",
  // Drawn by the app itself, while a book is added or first read.
  "POST /library/:id/cover": null,
  "POST /quiz-admin": "quiz_add",
  "PATCH /quiz-admin/:id": "quiz_edit",
  "POST /quiz-admin/:id/status": "quiz_status",
  "GET /quiz-admin/:id/results": "quiz_results",
  "GET /quiz-admin/:id/export": "quiz_export",
  "GET /quiz-admin/export": "quiz_export",
  "POST /quiz-admin/suggest": "quiz_suggest",
  "POST /quiz-admin/translate": "quiz_translate",
  "POST /quizzes/:id/register": "quiz_register",
  "POST /quizzes/:id/start": "quiz_start",
  // One for every question. The answers are kept with the quiz.
  "POST /quizzes/:id/answer": null,
  "POST /quizzes/:id/next": null,
  "POST /live": "live_open",
  "POST /live/join": "live_join",
  "POST /live/:id/remove": "live_remove",
  "POST /live/:id/control": "live_control",
  "POST /live/:id/answer": null,
  "POST /notices": "notice_add",
  "POST /notices/:id/remove": "notice_remove",
  "POST /reminders/subscribe": "reminder_subscribe",
  "POST /reminders/unsubscribe": "reminder_unsubscribe",
  "POST /reminders/personal": "reminder_change",
  "POST /leaderboard/visibility": "leaderboard_change",
  "POST /companion/ask": "ask",
  "POST /companion/quiz": "practice",
  "POST /companion/practice": "practice_finish",
  // Audio, sent in many small parts while the AI teacher talks or listens.
  "POST /companion/speech": null,
  "POST /companion/listen": null,
  "POST /companion/listen/early": null,
  "POST /companion/memory": "memory_save",
  "POST /companion/memory/forget": "memory_forget",
  "POST /profile": "profile_edit",
  "POST /profile/avatar": "photo_change",
  "POST /profile/photo": "photo_change",
  "POST /profile/photo/remove": "photo_change",
  "POST /profile/delete": "account_delete",
  // Saved by the app in the background while someone uses it.
  "POST /practice": null,
  "POST /preferences": null,
  "POST /app-records": null,
  "POST /feedback": "feedback_send",
  "POST /admin/feedback/:id/status": "feedback_status",
  "GET /admin/feedback/export": "feedback_export",
  // Looking at personal lists. Written for security, at most once in ten minutes.
  "GET /shivirs/:shivirId/children": "children_list",
  "GET /shivirs/:shivirId/children/:childId": "child_open",
  "GET /admin/shivirs/:shivirId/team": "team_list",
  "GET /admin/people": "people_search",
  "GET /admin/users": "people_search",
  "GET /dashboard": "dashboard_open",
  "GET /admin/feedback": "feedback_list",
  "GET /admin/activity": "activity_open",
};
const lookedAt = ["children_list", "child_open", "team_list", "people_search", "dashboard_open", "feedback_list", "activity_open"];
// Actions whose new item is named in the reply.
const creates = ["child_add", "quiz_add", "library_add", "notice_add", "programme_add", "group_add", "shivir_add"];
const roles = ["central_admin", "shivir_admin", "quiz_admin", "library_admin"];

const windowMs = 10 * 60_000;
const retryMs = 60_000;
// In ten minutes, from people who are not signed in: this many of one action from one internet address, and in all.
const perAddress = 10;
const fromEveryone = 100;

const maxWaiting = 5_000;
const keepDays = 365;

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
// Entries made before outcomes were saved all worked, except a wrong sign-in code.
const outcomeOf = "CASE WHEN e.action = 'sign_in_failed' THEN 'denied' ELSE e.outcome END";

export function createAudit(database: Pool, onError: (error: unknown) => void = () => {}) {
  let waiting: AuditEvent[] = [];
  let writing = Promise.resolve();
  // How often one kind of entry was asked for lately. Holds back repeats and floods.
  let recent = new Map<string, { until: number; count: number }>();

  function allow(key: string, limit: number, ms: number) {
    const now = Date.now();
    const slot = recent.get(key);
    if (slot && slot.until > now) return ++slot.count <= limit;
    if (recent.size >= maxWaiting) recent = new Map([...recent].filter(([, { until }]) => until > now).slice(-maxWaiting / 2));
    recent.set(key, { until: now + ms, count: 1 });
    return true;
  }

  // The Shivir is looked up while the subject still exists.
  async function write(events: AuditEvent[]) {
    await database.query(`
      INSERT INTO audit_events (at, request_id, account_id, action, outcome, detail, subject_id, shivir_id)
      SELECT e.at, e."requestId", (SELECT id FROM accounts WHERE id = e."accountId"), e.action, COALESCE(e.outcome, 'success'), e.detail, found.id, COALESCE(e."shivirId",
        (SELECT shivir_id FROM quizzes WHERE id = found.id), (SELECT shivir_id FROM library_documents WHERE id = found.id),
        (SELECT shivir_id FROM notices WHERE id = found.id), (SELECT shivir_id FROM programme_items WHERE id = found.id),
        (SELECT shivir_id FROM child_groups WHERE id = found.id),
        (SELECT q.shivir_id FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id WHERE l.id = found.id))
      FROM jsonb_to_recordset($1::jsonb) AS e(at timestamptz, "accountId" uuid, action text, outcome text, detail text,
        "subjectId" uuid, "shivirId" uuid, "requestId" uuid, "targetEmail" text, "targetPhone" text)
      CROSS JOIN LATERAL (SELECT COALESCE(e."subjectId",
        (SELECT account_id FROM auth_email_identities WHERE email = e."targetEmail" AND verified_at IS NOT NULL),
        (SELECT account_id FROM auth_phone_identities WHERE phone = e."targetPhone")) AS id) AS found
    `, [JSON.stringify(events)]);
  }

  function flush() {
    if (waiting.length) {
      const events = waiting;
      waiting = [];
      writing = writing.then(() => write(events)).catch((error) => {
        onError(error);
        // Kept for the next round, up to a limit, so a short database outage loses nothing.
        waiting = [...events, ...waiting].slice(-maxWaiting);
      });
    }
    return writing;
  }

  return {
    // `address` is given for someone who is not signed in. It only limits how many are written and is never saved.
    record(event: Omit<AuditEvent, "at">, from: { address?: string; rateLimited?: boolean } = {}) {
      if (from.address !== undefined) {
        if (!allow(`${event.action} ${from.address}`, perAddress, windowMs) || !allow(event.action, fromEveryone, windowMs)) return;
      } else if (event.outcome && event.outcome !== "success") {
        // The same refused or failed attempt, tried again and again, is written once a minute.
        const what = from.rateLimited ? [] : [event.outcome, event.shivirId, event.subjectId, event.detail, event.targetEmail, event.targetPhone];
        if (!allow([event.accountId, event.action, ...what].join(" "), 1, retryMs)) return;
      } else if (lookedAt.includes(event.action)) {
        // Searching or turning pages is not a new look.
        if (!allow([event.accountId, event.action, event.shivirId, event.subjectId].join(" "), 1, windowMs)) return;
      }
      if (waiting.length < maxWaiting) waiting.push({ ...event, at: new Date() });
    },
    flush,

    async removeOld() {
      await removeOlder(database, "audit_events", keepDays);
    },

    // The whole app's log, for super admins only. Newest first. `until` keeps the pages still while new entries arrive.
    async list(accountId: string, query: AuditQuery = {}) {
      const { rowCount } = await database.query("SELECT 1 FROM platform_super_admins WHERE account_id = $1", [accountId]);
      if (!rowCount) return null;
      const until = query.until ?? (await database.query<{ id: string }>("SELECT COALESCE(max(id), 0)::text AS id FROM audit_events")).rows[0].id;
      const values: unknown[] = [];
      const use = (value: unknown) => `$${values.push(value)}`;
      const where = [`e.id <= ${use(until)}::bigint`];
      if (query.area === "other") where.push(`e.action <> ALL(${use(auditActionCodes.filter((code) => areaOf(code) !== "other"))}::text[])`);
      else if (query.area) where.push(`e.action = ANY(${use(areaActions[query.area])}::text[])`);
      if (query.action) where.push(`e.action = ${use(query.action)}`);
      if (query.outcome) where.push(`${outcomeOf} = ${use(query.outcome)}`);
      // Days as they are in India.
      if (query.from) where.push(`e.at >= ${use(query.from)}::date::timestamp AT TIME ZONE 'Asia/Kolkata'`);
      if (query.to) where.push(`e.at < (${use(query.to)}::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'`);
      const search = query.q?.trim();
      if (search) {
        const like = use(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
        const digits = /^[+\d\s()-]+$/.test(search) ? search.replace(/\D/g, "") : "";
        const phone = use(digits.length >= 4 ? `%${digits}%` : null);
        const people = `SELECT id FROM accounts WHERE display_name ILIKE ${like}
          UNION SELECT account_id FROM auth_email_identities WHERE verified_at IS NOT NULL AND email ILIKE ${like}
          UNION SELECT account_id FROM auth_phone_identities WHERE phone LIKE ${phone}`;
        const targets = `${people}
          UNION SELECT id FROM quizzes WHERE title ILIKE ${like}
          UNION SELECT id FROM library_documents WHERE title ILIKE ${like}
          UNION SELECT id FROM notices WHERE title ILIKE ${like}
          UNION SELECT id FROM programme_items WHERE title ILIKE ${like}
          UNION SELECT id FROM child_groups WHERE name ILIKE ${like}
          UNION SELECT l.id FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id WHERE q.title ILIKE ${like}
          UNION SELECT id FROM children WHERE display_name ILIKE ${like}`;
        // A request id, copied from an error, finds what that request did.
        const request = uuid.test(search.toLowerCase()) ? ` OR e.request_id = ${use(search)}::uuid` : "";
        where.push(`(e.account_id IN (${people}) OR e.subject_id IN (${targets}) OR e.shivir_id IN (SELECT id FROM shivirs WHERE name ILIKE ${like})${request})`);
      }
      const filter = where.join(" AND ");
      const { rows: [{ total }] } = await database.query<{ total: number }>(`SELECT count(*)::int AS total FROM audit_events e WHERE ${filter}`, [...values]);
      const pageSize = query.pageSize ?? 25;
      const page = Math.min(query.page ?? 1, Math.max(1, Math.ceil(total / pageSize)));
      const { rows } = await database.query<AuditRow>(`
        SELECT e.id::text, e.at, e.action, ${outcomeOf} AS outcome, e.detail, e.request_id AS "requestId",
          a.display_name AS name, f.avatar, s.name AS "shivirName", COALESCE(
          (SELECT title FROM quizzes WHERE id = e.subject_id), (SELECT title FROM library_documents WHERE id = e.subject_id),
          (SELECT title FROM notices WHERE id = e.subject_id), (SELECT title FROM programme_items WHERE id = e.subject_id),
          (SELECT name FROM child_groups WHERE id = e.subject_id),
          (SELECT q.title FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id WHERE l.id = e.subject_id),
          (SELECT display_name FROM children WHERE id = e.subject_id),
          (SELECT display_name FROM accounts WHERE id = e.subject_id)) AS target
        FROM audit_events e
        LEFT JOIN accounts a ON a.id = e.account_id
        LEFT JOIN account_profiles f ON f.account_id = e.account_id
        LEFT JOIN shivirs s ON s.id = e.shivir_id
        WHERE ${filter}
        ORDER BY e.id DESC LIMIT ${use(pageSize)} OFFSET ${use((page - 1) * pageSize)}
      `, values);
      return {
        events: rows.map((row) => ({ ...row, area: areaOf(row.action) })),
        total, page, pageSize, until,
        options: { areas: auditAreas, actions: auditActionCodes.map((code) => ({ code, area: areaOf(code) })), outcomes: auditOutcomes },
      };
    },
  };
}

export type Audit = ReturnType<typeof createAudit>;

// For items that are deleted, so their Shivir cannot be looked up afterwards.
const places = new WeakMap<FastifyRequest, string>();
export function rememberShivir(request: FastifyRequest, shivirId: string | null) {
  if (shivirId) places.set(request, shivirId);
}

// For a request that changed nothing, such as the app saving again what it had already saved.
const unchanged = new WeakSet<FastifyRequest>();
export function skipRecord(request: FastifyRequest) {
  unchanged.add(request);
}

type Fields = { shivirId?: unknown; childId?: unknown; id?: unknown; quizId?: unknown; accountId?: unknown; managerId?: unknown; role?: unknown; action?: unknown; email?: unknown; phone?: unknown };
const id = (value: unknown) => typeof value === "string" && uuid.test(value) ? value : null;

// Runs after the reply, so it never slows a request down.
export function recordRequests(app: FastifyInstance, audit: Audit) {
  const actionOf = (request: FastifyRequest) => auditActions[`${request.method} ${request.routeOptions.url}`];
  const made = new WeakMap<FastifyRequest, string>();

  app.addHook("preSerialization", async (request, reply, payload) => {
    if (reply.statusCode < 300 && creates.includes(actionOf(request) ?? "")) {
      const answer = payload as { id?: unknown; child?: { id?: unknown } } | null;
      const created = id(answer?.id) ?? id(answer?.child?.id);
      if (created) made.set(request, created);
    }
    return payload;
  });

  app.addHook("onResponse", async (request, reply) => {
    let action = actionOf(request);
    if (!action || unchanged.has(request)) return;
    const status = reply.statusCode;
    if (status >= 300 && status < 400) return;
    const outcome: AuditOutcome = status < 300 ? "success" : status === 401 || status === 403 || status === 404 ? "denied" : "failed";
    // A video is read in many small parts. Only the first one counts as opening it.
    if (action === "library_open" && !/^(bytes=0-.*)?$/.test(request.headers.range ?? "")) return;
    const { viewer } = request as FastifyRequest & { viewer?: { id: string } | null };
    if (action === "sign_in" && status === 401) action = "sign_in_failed";
    // Without a session, only a wrong code and a request for a code are written, so nobody can fill the log.
    if (!viewer && action !== "sign_in_failed" && !(action === "code_request" && outcome === "success")) return;
    const params = (request.params ?? {}) as Fields;
    const query = (request.query ?? {}) as Fields;
    const body = (Buffer.isBuffer(request.body) || typeof request.body !== "object" ? {} : request.body ?? {}) as Fields;
    const roleChange = action === "staff_change";
    const created = made.get(request) ?? null;
    const shivirId = places.get(request) ?? (action === "shivir_add" ? created : null) ?? id(params.shivirId) ?? id(body.shivirId) ?? id(query.shivirId);
    audit.record({
      accountId: viewer?.id ?? null, action, outcome, shivirId, requestId: request.id,
      subjectId: id(params.id) ?? id(params.childId) ?? id(body.quizId) ?? (roleChange ? id(body.accountId) : action === "shivir_add" ? null : created),
      // Fixed codes only. Whatever else was typed stays out.
      detail: roleChange && typeof body.role === "string" && roles.includes(body.role) && (body.action === "grant" || body.action === "revoke")
        ? `${body.action}:${body.role}` : null,
      targetEmail: roleChange && typeof body.email === "string" ? body.email.trim().toLowerCase() : null,
      targetPhone: roleChange && typeof body.phone === "string" ? normalizePhone(body.phone) : null,
    }, { address: viewer ? undefined : request.ip, rateLimited: status === 429 });
    // A Shivir made together with its first admin also gives that person a role.
    if (action === "shivir_add" && outcome === "success" && viewer && id(body.managerId)) {
      audit.record({ accountId: viewer.id, action: "staff_change", detail: "grant:shivir_admin", shivirId, subjectId: id(body.managerId), requestId: request.id });
    }
  });
}
