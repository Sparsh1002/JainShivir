import type { Pool } from "pg";
import { removeOlder } from "../logs/service.js";
import type { Locale } from "../modules/languages.js";
import { csvCell } from "../modules/standings.js";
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
export type FeedbackFilter = { category?: Category; status?: Status };
type FeedbackRow = Omit<FeedbackDraft, "id"> & { id: string; at: Date; name: string; status: Status };

export const feedbackLimits = { perHour: 5, page: 30, export: 5_000, days: 365 };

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
  // Messages belong to no Shivir, so nobody who looks after a single Shivir may read them.
  async function canRead(accountId: string) {
    return Boolean((await database.query("SELECT 1 FROM platform_super_admins WHERE account_id = $1", [accountId])).rowCount);
  }

  async function read({ category, status }: FeedbackFilter, before: string | null, count: number) {
    const { rows } = await database.query<FeedbackRow>(`
      SELECT f.id, f.at, a.display_name AS name, f.category, f.message, f.status, f.version, f.page, f.device, f.locale, f.theme, f.request_id AS "requestId"
      FROM feedback f JOIN accounts a ON a.id = f.account_id
      WHERE ($1::text IS NULL OR f.category = $1) AND ($2::text IS NULL OR f.status = $2)
        AND ($3::uuid IS NULL OR (f.at, f.id) < (SELECT at, id FROM feedback WHERE id = $3))
      ORDER BY f.at DESC, f.id DESC LIMIT $4
    `, [category ?? null, status ?? null, before, count]);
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
    async list(accountId: string, filter: FeedbackFilter, before: string | null) {
      if (!await canRead(accountId)) return null;
      const rows = await read(filter, before, feedbackLimits.page + 1);
      const messages = rows.slice(0, feedbackLimits.page);
      return { messages, next: rows.length > messages.length ? messages[messages.length - 1].id : null };
    },

    async setStatus(accountId: string, id: string, status: Status) {
      if (!await canRead(accountId)) return false;
      return Boolean((await database.query("UPDATE feedback SET status = $2 WHERE id = $1", [id, status])).rowCount);
    },

    async csv(accountId: string, filter: FeedbackFilter, locale: Locale) {
      if (!await canRead(accountId)) return null;
      const text = words[locale];
      const rows = (await read(filter, null, feedbackLimits.export)).map((row) => [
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
