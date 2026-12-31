import type { Pool } from "pg";
import { holdShivirManager, managesShivir, runsTheApp } from "../platform-access.js";
import { transaction } from "../transaction.js";

const maxPdfBytes = 15 * 1024 * 1024;
export const maxVideoBytes = 60 * 1024 * 1024;
// A player asks for a video part by part. A small part keeps memory use low when many people watch.
const partBytes = 2 * 1024 * 1024;
export type DocumentDetails = { title: string; description: string; language: string; category: string };
type LibraryDocument = DocumentDetails & {
  id: string; kind: "pdf" | "video" | "youtube"; videoId: string | null; fileSize: number; cover: string | null; published: boolean; shivirName: string; canPublish: boolean; canRemove: boolean;
};

const libraryAdmin = `EXISTS (SELECT 1 FROM platform_library_admins WHERE account_id = $1)`;
const canPublish = `(
  ${runsTheApp("$1")}
  OR ${libraryAdmin}
  OR (d.shivir_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM active_memberships m WHERE m.account_id = $1 AND m.shivir_id = d.shivir_id AND m.role = 'shivir_admin'
  )))`;
// Uploaders can withdraw their own draft, but approval stays with an admin.
const canSeeDraft = `(${canPublish} OR d.uploaded_by = $1)`;
const canOpen = `(d.published_at IS NOT NULL OR ${canSeeDraft})`;
const canManage = `(${canPublish} OR (d.uploaded_by = $1 AND d.published_at IS NULL))`;

// Trust the bytes, not the type the browser sent.
export function fileType(content: Buffer) {
  if (content.toString("latin1", 0, 5) === "%PDF-") return content.length <= maxPdfBytes ? "application/pdf" : null;
  if (content.toString("latin1", 4, 8) === "ftyp") return "video/mp4";
  if (content.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";
  return null;
}

const videoHosts = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];
export function youtubeId(link: string) {
  const url = URL.parse(link.trim());
  if (!url || url.protocol !== "https:" || !videoHosts.includes(url.hostname)) return null;
  const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1];
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export function createLibrary(database: Pool) {
  return {
    async list(accountId: string) {
      const { rows } = await database.query<LibraryDocument>(`
        SELECT d.id, d.kind, d.video_id AS "videoId", d.title, d.description, d.language, d.category, d.file_size AS "fileSize",
          (SELECT c.version FROM library_covers c WHERE c.document_id = d.id) AS cover,
          d.published_at IS NOT NULL AS published, d.shivir_id AS "shivirId", COALESCE(s.name, '') AS "shivirName", ${canPublish} AS "canPublish",
          ${canManage} AS "canRemove"
        FROM library_documents d LEFT JOIN shivirs s ON s.id = d.shivir_id
        WHERE ${canOpen}
        ORDER BY d.published_at IS NOT NULL, d.published_at DESC, d.created_at DESC, d.id
        LIMIT 200
      `, [accountId]);
      const { rows: uploadScopes } = await database.query<{ id: string; name: string }>(`
        SELECT s.id, s.name FROM shivirs s
        WHERE s.archived_at IS NULL AND ${managesShivir("$1", "s.id")} ORDER BY s.name, s.id
      `, [accountId]);
      const { rowCount: everywhere } = await database.query(`SELECT 1 WHERE ${libraryAdmin} OR ${runsTheApp("$1")}`, [accountId]);
      return { documents: rows, uploadScopes, canUploadGlobal: Boolean(everywhere) };
    },

    // Which of these books this person may still open. A phone asks this about the books it keeps.
    async stillOpen(accountId: string, ids: string[]) {
      const { rows } = await database.query<{ id: string }>(`SELECT d.id FROM library_documents d WHERE d.id = ANY($2::uuid[]) AND d.kind = 'pdf' AND ${canOpen}`, [accountId, ids]);
      return rows.map(({ id }) => id);
    },

    // Whoever may delete a book may also give it a cover. After approval that is only an admin, so an approved book keeps its look.
    async saveCover(accountId: string, documentId: string, content: Buffer) {
      const { rows: [saved] } = await database.query<{ version: string }>(`
        INSERT INTO library_covers (document_id, content)
        SELECT d.id, $3 FROM library_documents d WHERE d.id = $2 AND d.kind = 'pdf' AND ${canManage}
        ON CONFLICT (document_id) DO UPDATE SET content = excluded.content, version = gen_random_uuid(), updated_at = now()
        RETURNING version
      `, [accountId, documentId, content]);
      return saved?.version ?? null;
    },

    async cover(accountId: string, documentId: string) {
      const { rows: [cover] } = await database.query<{ version: string; content: Buffer }>(`
        SELECT c.version, c.content FROM library_covers c JOIN library_documents d ON d.id = c.document_id WHERE d.id = $2 AND ${canOpen}
      `, [accountId, documentId]);
      return cover ?? null;
    },

    // The source is a file, or the id of a YouTube video.
    upload(accountId: string, shivirId: string, details: DocumentDetails, source: { content: Buffer; type: string } | { videoId: string }) {
      return transaction(database, async (client) => {
        if (!await holdShivirManager(client, accountId, shivirId)) return null;
        const { rows: [saved] } = await client.query<{ id: string }>(`
          INSERT INTO library_documents (shivir_id, title, description, language, category, file_size, uploaded_by, kind, content_type, video_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id
        `, [shivirId, details.title, details.description, details.language, details.category, "content" in source ? source.content.length : 0, accountId,
          ..."content" in source ? [source.type === "application/pdf" ? "pdf" : "video", source.type, null] : ["youtube", "", source.videoId]]);
        if ("content" in source) await client.query("INSERT INTO library_files (document_id, content) VALUES ($1, $2)", [saved.id, source.content]);
        return saved.id;
      });
    },

    async setPublished(accountId: string, documentId: string, published: boolean) {
      const { rowCount } = await database.query(`
        UPDATE library_documents d SET
          published_at = CASE WHEN $3 THEN COALESCE(d.published_at, now()) END,
          published_by = CASE WHEN $3 THEN COALESCE(d.published_by, $1) END
        WHERE d.id = $2 AND ${canPublish}
      `, [accountId, documentId, published]);
      return Boolean(rowCount);
    },

    async remove(accountId: string, documentId: string) {
      const { rows: [removed] } = await database.query<{ shivirId: string }>(`
        DELETE FROM library_documents d
        WHERE d.id = $2 AND ${canManage} RETURNING d.shivir_id AS "shivirId"
      `, [accountId, documentId]);
      return removed ?? null;
    },

    // With a range, returns that part only. "start" can be negative, which means that many bytes from the end.
    async file(accountId: string, documentId: string, range?: { start: number; end: number | null }) {
      const { rows: [found] } = await database.query<{ size: number; type: string }>(`
        SELECT d.file_size AS size, d.content_type AS type FROM library_documents d
        WHERE d.id = $2 AND d.kind <> 'youtube' AND ${canOpen}
      `, [accountId, documentId]);
      if (!found) return null;
      const start = !range ? 0 : range.start < 0 ? Math.max(0, found.size + range.start) : range.start;
      const end = range ? Math.min(range.end ?? found.size - 1, found.size - 1, start + partBytes - 1) : found.size - 1;
      if (start > end) return { ...found, start, end, content: null };
      const { rows: [file] } = await database.query<{ content: Buffer }>(
        "SELECT substring(content FROM $2 FOR $3) AS content FROM library_files WHERE document_id = $1", [documentId, start + 1, end - start + 1]);
      return file ? { ...found, start, end, content: file.content } : null;
    },
  };
}

export type Library = ReturnType<typeof createLibrary>;
