import type { Pool } from "pg";
import { removeOlder } from "../logs/service.js";
import type { Locale } from "../modules/languages.js";
import { csvCell } from "../modules/standings.js";
import { isSuperAdmin } from "../platform-access.js";
import { transaction } from "../transaction.js";

export const categories = ["broken", "idea", "content", "sound", "account", "other"] as const;
export const statuses = ["new", "seen", "done"] as const;
export const devices = ["phone", "web"] as const;
export const themes = ["light", "dark"] as const;
export type Category = typeof categories[number];
export type Status = typeof statuses[number];

export type FeedbackDraft = {
  id: string; category: Category; message: string; version: string; page: string; device: typeof devices[number]; locale: Locale; theme: typeof themes[number]; requestId: string | null;
};
export type FeedbackFilter = {
  q?: string; category?: Category; status?: Status; device?: typeof devices[number]; language?: Locale; screen?: string; from?: string; to?: string;
};
// `until` keeps the pages still while new messages arrive.
export type FeedbackQuery = FeedbackFilter & { page?: number; pageSize?: number; until?: string };
type FeedbackRow = Omit<FeedbackDraft, "id"> & { id: string; at: Date; name: string; status: Status };

export const feedbackLimits = { perHour: 5, export: 5_000, days: 365 };
export const feedbackPageSizes = [10, 25, 50, 100];

const words = {
  en: {
    head: ["Date and time (India)", "Category", "Status", "Name", "Message", "App version", "Page", "Phone or web", "Language", "Look", "Request number"],
    category: { broken: "Something is not working", idea: "Idea", content: "Content or translation is wrong", sound: "Sound or voice", account: "Account or login", other: "Other" },
    status: { new: "New", seen: "Seen", done: "Done" },
  },
  hi: {
    head: ["तारीख और समय (भारत)", "विषय", "स्थिति", "नाम", "संदेश", "ऐप का संस्करण", "पेज", "फ़ोन या वेब", "भाषा", "रूप", "अनुरोध संख्या"],
    category: { broken: "कुछ काम नहीं कर रहा", idea: "सुझाव", content: "सामग्री या अनुवाद गलत है", sound: "ध्वनि या आवाज़", account: "खाता या लॉगिन", other: "कुछ और" },
    status: { new: "नया", seen: "देखा गया", done: "पूरा हुआ" },
  },
  hinglish: {
    head: ["Date aur time (India)", "Vishay", "Status", "Naam", "Message", "App version", "Page", "Phone ya web", "Bhasha", "Look", "Request number"],
    category: { broken: "Kuch kaam nahi kar raha", idea: "Sujhav", content: "Content ya translation galat hai", sound: "Sound ya awaaz", account: "Account ya login", other: "Kuch aur" },
    status: { new: "Naya", seen: "Dekha gaya", done: "Poora hua" },
  },
} satisfies Record<Locale, { head: string[]; category: Record<Category, string>; status: Record<Status, string> }>;

const indiaTime = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");

export function createFeedback(database: Pool) {
  // Super admins only. Central managers and everyone who looks after a Shivir are refused.
  const canRead = (accountId: string) => isSuperAdmin(database, accountId);

  function matching({ q, category, status, device, language, screen, from, to }: FeedbackFilter, until?: string) {
    const values: unknown[] = [];
    const use = (value: unknown) => `$${values.push(value)}`;
    const where = ["true"];
    if (until) where.push(`f.at <= ${use(until)}::timestamptz`);
    for (const [column, value] of [["category", category], ["status", status], ["device", device], ["locale", language], ["page", screen]]) {
      if (value) where.push(`f.${column} = ${use(value)}`);
    }
    // Days as they are in India.
    if (from) where.push(`f.at >= ${use(from)}::date::timestamp AT TIME ZONE 'Asia/Kolkata'`);
    if (to) where.push(`f.at < (${use(to)}::date + 1)::timestamp AT TIME ZONE 'Asia/Kolkata'`);
    // Tidied like a stored message.
    const search = q?.normalize("NFC").replace(/\s+/gu, " ").trim();
    if (search) {
      const like = use(`%${search.replace(/[\\%_]/g, "\\$&")}%`);
      where.push(`(f.message ILIKE ${like} OR a.display_name ILIKE ${like} OR f.version ILIKE ${like} OR f.request_id::text ILIKE ${like})`);
    }
    return { values, use, sql: `FROM feedback f JOIN accounts a ON a.id = f.account_id WHERE ${where.join(" AND ")}` };
  }

  async function read({ values, use, sql }: ReturnType<typeof matching>, count: number, skip = 0) {
    const { rows } = await database.query<FeedbackRow>(`
      SELECT f.id, f.at, a.display_name AS name, f.category, f.message, f.status, f.version, f.page, f.device, f.locale, f.theme, f.request_id AS "requestId"
      ${sql} ORDER BY f.at DESC, f.id DESC LIMIT ${use(count)} OFFSET ${use(skip)}
    `, values);
    return rows;
  }

  return {
    canRead,

    // The same id again is the same message, so it is neither stored nor counted twice.
    add(accountId: string, draft: FeedbackDraft): Promise<"saved" | "often"> {
      return transaction(database, async (client) => {
        // Messages of one person wait for each other, or several at once would all pass the limit.
        await client.query("SELECT 1 FROM accounts WHERE id = $1 FOR NO KEY UPDATE", [accountId]);
        const { rows: [{ known, recent }] } = await client.query<{ known: boolean; recent: number }>(`
          SELECT EXISTS (SELECT 1 FROM feedback WHERE account_id = $1 AND client_id = $2) AS known,
            (SELECT count(*)::int FROM feedback WHERE account_id = $1 AND at > now() - interval '1 hour') AS recent
        `, [accountId, draft.id]);
        if (known) return "saved";
        if (recent >= feedbackLimits.perHour) return "often";
        await client.query(`
          INSERT INTO feedback (account_id, client_id, category, message, version, page, device, locale, theme, request_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [accountId, draft.id, draft.category, draft.message, draft.version, draft.page, draft.device, draft.locale, draft.theme, draft.requestId]);
        return "saved";
      });
    },

    // A person's own messages, with everything that was sent along, for the copy of their details.
    async own(accountId: string) {
      const { rows } = await database.query<Omit<FeedbackRow, "id" | "name">>(`
        SELECT at, category, status, message, version, page, device, locale, theme, request_id AS "requestId" FROM feedback WHERE account_id = $1 ORDER BY at DESC, id DESC
      `, [accountId]);
      return rows;
    },

    // Null for everyone who may not read.
    async list(accountId: string, { page = 1, pageSize = 25, until, ...filter }: FeedbackQuery = {}) {
      if (!await canRead(accountId)) return null;
      // The time is kept as text, because a Date would lose the microseconds and with them the newest message.
      const { rows: [stored] } = await database.query<{ newest: string; screens: string[] }>(`
        SELECT to_char(COALESCE(max(at), now()) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS newest,
          COALESCE(array_agg(DISTINCT page), '{}') AS screens FROM feedback
      `);
      const match = matching(filter, until ?? stored.newest);
      const { rows: [{ total }] } = await database.query<{ total: number }>(`SELECT count(*)::int AS total ${match.sql}`, [...match.values]);
      const shown = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
      const messages = await read(match, pageSize, (shown - 1) * pageSize);
      return { messages, total, page: shown, pageSize, until: until ?? stored.newest, screens: stored.screens };
    },

    async setStatus(accountId: string, id: string, status: Status) {
      if (!await canRead(accountId)) return false;
      return Boolean((await database.query("UPDATE feedback SET status = $2 WHERE id = $1", [id, status])).rowCount);
    },

    async csv(accountId: string, filter: FeedbackFilter, locale: Locale) {
      if (!await canRead(accountId)) return null;
      const text = words[locale];
      const rows = (await read(matching(filter), feedbackLimits.export)).map((row) => [
        indiaTime(row.at), text.category[row.category], text.status[row.status], row.name, row.message, row.version, row.page, row.device, row.locale, row.theme, row.requestId,
      ]);
      // The mark at the start tells Excel that this is UTF-8, so Hindi is readable.
      return `\ufeff${[text.head, ...rows].map((cells) => cells.map(csvCell).join(",")).join("\r\n")}\r\n`;
    },

    async removeOld() {
      await removeOlder(database, "feedback", feedbackLimits.days);
    },
  };
}

export type Feedback = ReturnType<typeof createFeedback>;
