import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Pool } from "pg";
import { removeOlder } from "../logs/service.js";

type AuditEvent = { accountId: string | null; action: string; shivirId: string | null; subjectId: string | null; requestId?: string; at: Date };
type AuditRow = { id: string; at: Date; action: string; name: string | null; shivirName: string | null; subject: string | null };

// Every request that changes something has a name here. A test fails when a new route is missing.
// null means the change is already stored in its own table, or is too small and frequent to be useful.
export const auditActions: Record<string, string | null> = {
  "POST /auth/otp/verify": "sign_in",
  "POST /auth/registration/profile": "sign_up",
  "POST /auth/sign-out": "sign_out",
  "POST /auth/sign-out-others": "sign_out_others",
  "POST /auth/phone/link/verify": "phone_link",
  "POST /auth/contact/verify": "contact_change",
  "POST /auth/otp/start": null,
  "POST /auth/phone/otp/start": null,
  "POST /auth/phone/link/start": null,
  "POST /auth/contact/start": null,
  "POST /auth/registration/start": null,
  "POST /auth/registration/contact/start": null,
  "POST /shivirs/:shivirId/children": "child_add",
  "PATCH /shivirs/:shivirId/children/:childId": "child_edit",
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
  "POST /admin/shivir-details": "shivir_add",
  "PATCH /admin/shivir-details/:shivirId": "shivir_edit",
  "POST /admin/shivir-details/:shivirId/archive": "shivir_archive",
  "POST /library": "library_add",
  "POST /library/youtube": "library_add",
  "POST /library/:id/publish": "library_publish",
  "POST /library/:id/remove": "library_remove",
  "GET /library/:id/file": "library_open",
  // Part of adding a book, not something a person does.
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
  "POST /quizzes/:id/answer": null,
  "POST /quizzes/:id/next": null,
  "POST /live": "live_open",
  "POST /live/join": "live_join",
  "POST /live/:id/remove": "live_remove",
  "POST /live/:id/control": "live_control",
  "POST /live/:id/answer": null,
  "POST /notices": "notice_add",
  "POST /notices/:id/remove": "notice_remove",
  "POST /reminders/subscribe": null,
  "POST /reminders/unsubscribe": null,
  "POST /reminders/personal": "reminder_change",
  "POST /leaderboard/visibility": "leaderboard_change",
  "POST /companion/ask": "ask",
  "POST /companion/quiz": "practice",
  "POST /companion/practice": null,
  "POST /companion/speech": null,
  "POST /companion/listen": null,
  "POST /companion/listen/early": null,
  "POST /companion/memory": null,
  "POST /companion/memory/forget": null,
  "POST /profile": "profile_edit",
  "POST /profile/avatar": "photo_change",
  "POST /profile/photo": "photo_change",
  "POST /profile/photo/remove": "photo_change",
  "POST /profile/delete": "account_delete",
  // Frequent personal progress. Stored in its own tables; not useful in the staff activity log.
  "POST /practice": null,
  "POST /preferences": null,
  "POST /app-records": null,
  "POST /feedback": null,
  "POST /admin/feedback/:id/status": "feedback_status",
  "GET /admin/feedback/export": "feedback_export",
  // Looking at personal lists. Written down for security, and left out of the log that staff see in the app.
  "GET /shivirs/:shivirId/children": "children_list",
  "GET /shivirs/:shivirId/children/:childId": "child_open",
  "GET /admin/shivirs/:shivirId/team": "team_list",
  "GET /dashboard": "dashboard_open",
  "GET /admin/feedback": "feedback_list",
};
const lookedAt = ["children_list", "child_open", "team_list", "dashboard_open", "feedback_list"];
// The last two are written by the commands that appoint someone from the server itself: auth/accounts.ts.
const notInApp = [...lookedAt, "organizer_granted", "super_admin_granted"];
const lookAgainMs = 10 * 60_000;

const maxWaiting = 5_000;
const keepDays = 365;

export function createAudit(database: Pool, onError: (error: unknown) => void = () => {}) {
  let waiting: AuditEvent[] = [];
  let writing = Promise.resolve();
  // When someone last looked at a list. Searching or turning pages is not a new look.
  let looks = new Map<string, number>();

  // The Shivir is looked up while the subject still exists.
  async function write(events: AuditEvent[]) {
    await database.query(`
      INSERT INTO audit_events (at, request_id, account_id, action, subject_id, shivir_id)
      SELECT e.at, e."requestId", (SELECT id FROM accounts WHERE id = e."accountId"), e.action, e."subjectId", COALESCE(e."shivirId",
        (SELECT shivir_id FROM quizzes WHERE id = e."subjectId"), (SELECT shivir_id FROM library_documents WHERE id = e."subjectId"),
        (SELECT shivir_id FROM notices WHERE id = e."subjectId"),
        (SELECT q.shivir_id FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id WHERE l.id = e."subjectId"))
      FROM jsonb_to_recordset($1::jsonb) AS e(at timestamptz, "accountId" uuid, action text, "subjectId" uuid, "shivirId" uuid, "requestId" uuid)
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
    record(event: Omit<AuditEvent, "at">) {
      if (lookedAt.includes(event.action)) {
        const now = Date.now();
        const look = [event.accountId, event.action, event.shivirId, event.subjectId].join(" ");
        if (now - (looks.get(look) ?? 0) < lookAgainMs) return;
        if (looks.size >= maxWaiting) looks = new Map([...looks].filter(([, at]) => now - at < lookAgainMs).slice(-maxWaiting / 2));
        looks.set(look, now);
      }
      if (waiting.length < maxWaiting) waiting.push({ ...event, at: new Date() });
    },
    flush,

    async removeOld() {
      await removeOlder(database, "audit_events", keepDays);
    },

    // A super admin sees everything. A Shivir admin sees only what happened in their own Shivirs.
    async list(accountId: string, before: string | null, shivirId: string | null) {
      const { rows: scopes } = await database.query<{ id: string; name: string }>(`
        SELECT s.id, s.name FROM shivirs s
        WHERE EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1)
          OR EXISTS (SELECT 1 FROM memberships m WHERE m.account_id = $1 AND m.shivir_id = s.id AND m.role = 'shivir_admin')
        ORDER BY s.name, s.id
      `, [accountId]);
      const { rows: [{ all }] } = await database.query<{ all: boolean }>("SELECT EXISTS (SELECT 1 FROM platform_super_admins WHERE account_id = $1) AS all", [accountId]);
      if ((!all && !scopes.length) || (shivirId && !scopes.some(({ id }) => id === shivirId))) return null;
      const { rows: events } = await database.query<AuditRow>(`
        SELECT e.id::text, e.at, e.action, a.display_name AS name, s.name AS "shivirName", COALESCE(
          (SELECT title FROM quizzes WHERE id = e.subject_id), (SELECT title FROM library_documents WHERE id = e.subject_id),
          (SELECT title FROM notices WHERE id = e.subject_id), (SELECT title FROM programme_items WHERE id = e.subject_id),
          (SELECT name FROM child_groups WHERE id = e.subject_id),
          (SELECT q.title FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id WHERE l.id = e.subject_id)) AS subject
        FROM audit_events e LEFT JOIN accounts a ON a.id = e.account_id LEFT JOIN shivirs s ON s.id = e.shivir_id
        WHERE ($1::bigint IS NULL OR e.id < $1) AND ($2 OR e.shivir_id = ANY($3)) AND e.action <> ALL($4)
        ORDER BY e.id DESC LIMIT 51
      `, [before, all && !shivirId, shivirId ? [shivirId] : scopes.map(({ id }) => id), notInApp]);
      return { scopes, events: events.slice(0, 50), next: events.length > 50 ? events[49].id : null };
    },
  };
}

export type Audit = ReturnType<typeof createAudit>;

// For items that are deleted, so their Shivir cannot be looked up afterwards.
const places = new WeakMap<FastifyRequest, string>();
export function rememberShivir(request: FastifyRequest, shivirId: string | null) {
  if (shivirId) places.set(request, shivirId);
}

type Fields = { shivirId?: unknown; childId?: unknown; id?: unknown; quizId?: unknown };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const id = (value: unknown) => typeof value === "string" && uuid.test(value) ? value : null;

// Runs after the reply, so it never slows a request down.
export function recordRequests(app: FastifyInstance, audit: Audit) {
  app.addHook("onResponse", async (request, reply) => {
    const action = auditActions[`${request.method} ${request.routeOptions.url}`];
    if (!action) return;
    const failedSignIn = action === "sign_in" && reply.statusCode === 401;
    if (reply.statusCode >= 300 && !failedSignIn) return;
    // A video is read in many small parts. Only the first one counts as opening it.
    if (action === "library_open" && !/^(bytes=0-.*)?$/.test(request.headers.range ?? "")) return;
    const { viewer } = request as FastifyRequest & { viewer?: { id: string } | null };
    if (action === "sign_in" && !viewer && !failedSignIn) return;
    const params = (request.params ?? {}) as Fields;
    const query = (request.query ?? {}) as Fields;
    const body = (Buffer.isBuffer(request.body) || typeof request.body !== "object" ? {} : request.body ?? {}) as Fields;
    audit.record({
      accountId: viewer?.id ?? null, action: failedSignIn ? "sign_in_failed" : action,
      shivirId: places.get(request) ?? id(params.shivirId) ?? id(body.shivirId) ?? id(query.shivirId),
      subjectId: id(params.id) ?? id(params.childId) ?? id(body.quizId), requestId: request.id,
    });
  });
}
