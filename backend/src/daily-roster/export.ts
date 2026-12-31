import type { FastifyPluginAsync } from "fastify";
import type { Pool } from "pg";
import type { SessionUser } from "../auth/service.js";
import { calendarDateSchema, isCalendarDate } from "../calendar-date.js";
import { shivirParams, type ShivirParams } from "../children/params.js";
import { perMinute } from "../limits.js";
import { csvCell } from "../modules/standings.js";
import { managesShivir } from "../platform-access.js";

export const maxExportDays = 31;
const locales = ["en", "hi", "hinglish"] as const;
type Locale = typeof locales[number];

// The same words as on the attendance and Tap pages.
const words: Record<Locale, { head: string[]; group: string; present: string; absent: string; unmarked: string; noTap: string; same: (number: number, total: number) => string; phone: (end: string) => string }> = {
  en: {
    head: ["Date", "Name", "Same name", "Attendance", "Daily Tap"], group: "Group", present: "Present", absent: "Absent", unmarked: "Not marked", noTap: "No Tap recorded",
    same: (number, total) => `${number} of ${total} with this name`, phone: (end) => `guardian’s phone ends in ${end}`,
  },
  hi: {
    head: ["तारीख", "नाम", "एक जैसे नाम", "उपस्थिति", "दैनिक तप"], group: "समूह", present: "उपस्थित", absent: "अनुपस्थित", unmarked: "दर्ज नहीं", noTap: "कोई तप दर्ज नहीं",
    same: (number, total) => `इस नाम के ${total} बच्चों में से ${number}`, phone: (end) => `अभिभावक के फ़ोन के आखिरी अंक ${end}`,
  },
  hinglish: {
    head: ["Tareekh", "Naam", "Ek jaise naam", "Attendance", "Daily Tap"], group: "Group", present: "Present", absent: "Absent", unmarked: "Mark nahi kiya", noTap: "Koi Tap record nahi hai",
    same: (number, total) => `Is naam ke ${total} bachchon mein se ${number}`, phone: (end) => `guardian ke phone ke aakhri ank ${end}`,
  },
};

type Child = { id: string; name: string; number: number; total: number; phoneEnd: string | null; group: string | null };
type Mark = { date: string; childId: string; status: string };

export function createRosterExport(database: Pool) {
  return {
    // Only whoever manages the Shivir, exactly like the roster pages. A day is included once anything is saved for it, with every child of the Shivir.
    async csv(accountId: string, shivirId: string, from: string, to: string, locale: Locale) {
      const { rowCount } = await database.query(
        `SELECT 1 FROM shivirs s WHERE s.id = $2 AND ${managesShivir("$1", "s.id")}`, [accountId, shivirId]);
      if (!rowCount) return null;
      const range = [shivirId, from, to];
      const [{ rows: children }, { rows: marks }, { rows: taps }, { rowCount: grouped }] = await Promise.all([
        // Numbered like the roster, so "2 of 3" means the same child here.
        database.query<Child>(`
          SELECT c.id, c.display_name AS name, c.number::int, c.total::int, right(p.phone, 4) AS "phoneEnd", g.name AS "group"
          FROM (
            SELECT id, shivir_id, display_name, group_id, count(*) OVER same AS total, row_number() OVER (same ORDER BY display_name, id) AS number
            FROM children WHERE shivir_id = $1
            WINDOW same AS (PARTITION BY lower(btrim(regexp_replace(display_name, '[[:space:]]+', ' ', 'g'))))
          ) c LEFT JOIN child_parent_phone_access p ON p.shivir_id = c.shivir_id AND p.child_id = c.id
          LEFT JOIN child_groups g ON g.shivir_id = c.shivir_id AND g.id = c.group_id
          ORDER BY c.display_name, c.id
        `, [shivirId]),
        database.query<Mark>(`
          SELECT event_date::text AS date, child_id AS "childId", status FROM attendance_marks
          WHERE shivir_id = $1 AND event_date BETWEEN $2 AND $3 AND status IS NOT NULL
        `, range),
        database.query<Mark>(`
          SELECT t.event_date::text AS date, t.child_id AS "childId", CASE $4 WHEN 'hi' THEN k.name_hi WHEN 'hinglish' THEN COALESCE(k.name_hinglish, k.name_en) ELSE k.name_en END AS status
          FROM tap_marks t JOIN tap_types k ON k.code = t.status WHERE t.shivir_id = $1 AND t.event_date BETWEEN $2 AND $3
        `, [...range, locale]),
        database.query("SELECT 1 FROM child_groups WHERE shivir_id = $1 LIMIT 1", [shivirId]),
      ]);
      const text = words[locale];
      // The column is there only for a Shivir that has groups.
      const head = grouped ? [...text.head.slice(0, 3), text.group, ...text.head.slice(3)] : text.head;
      const attendance = new Map(marks.map(({ date, childId, status }) => [`${date} ${childId}`, status === "present" ? text.present : text.absent]));
      const tap = new Map(taps.map(({ date, childId, status }) => [`${date} ${childId}`, status]));
      const dates = [...new Set([...marks, ...taps].map(({ date }) => date))].sort();
      const people = children.map(({ id, name, number, total, phoneEnd, group }) => ({
        id, cells: `${csvCell(name)},${csvCell(total > 1 ? [text.same(number, total), phoneEnd && text.phone(phoneEnd)].filter(Boolean).join(", ") : "")}${grouped ? `,${csvCell(group ?? "")}` : ""}`,
      }));
      const lines = dates.flatMap((date) => people.map(({ id, cells }) => {
        const key = `${date} ${id}`;
        return `${date},${cells},${csvCell(attendance.get(key) ?? text.unmarked)},${csvCell(tap.get(key) ?? text.noTap)}`;
      }));
      // The mark at the front tells Excel that the file is UTF-8, so Hindi names open correctly.
      return { days: dates.length, csv: `\ufeff${[head.map(csvCell).join(","), ...lines].join("\r\n")}\r\n` };
    },
  };
}

export type RosterExport = ReturnType<typeof createRosterExport>;

type Query = { from: string; to: string; locale: Locale };

export const rosterExportRoutes: FastifyPluginAsync<{ rosterExport: RosterExport }> = async (app, { rosterExport }) => {
  app.get<{ Params: ShivirParams; Querystring: Query }>("/shivirs/:shivirId/roster-export", {
    config: perMinute(10),
    schema: {
      params: shivirParams,
      querystring: {
        type: "object", additionalProperties: false, required: ["from", "to"],
        properties: { from: calendarDateSchema, to: calendarDateSchema, locale: { type: "string", enum: locales, default: "en" } },
      },
    },
  }, async (request, reply) => {
    const { from, to, locale } = request.query;
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (!isCalendarDate(from) || !isCalendarDate(to) || !(days >= 1 && days <= maxExportDays)) return reply.code(400).send({ error: "invalid_range" });
    const file = await rosterExport.csv(request.getDecorator<SessionUser>("viewer").id, request.params.shivirId, from, to, locale);
    if (!file) return reply.code(404).send({ error: "not_found" });
    if (!file.days) return reply.code(409).send({ error: "no_records" });
    return reply.type("text/csv; charset=utf-8").header("Content-Disposition", `attachment; filename="attendance-${from}-${to}.csv"`).send(file.csv);
  });
};
