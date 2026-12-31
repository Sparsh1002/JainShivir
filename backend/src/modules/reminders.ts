import type { Pool } from "pg";
import { sendNotification } from "web-push";
import { absencePush, absences } from "../shivir-setup/absences.js";
import { reaches, type PersonalKind } from "./notices.js";
import { eligible } from "./quizzes.js";

export type Subscription = { endpoint: string; p256dh: string; auth: string; locale: string };
type QuizKind = "new" | "quiz" | "live";
type Due = Subscription & { kind: QuizKind | "notice" | "event" | "absence" | "absence_fix"; subjectId: string; title: string; titles: Record<string, { title: string }>; detail: string };
type Message = Subscription & { title: string; body: string; view: string; tag: string };
type SendPush = (subscription: Subscription, payload: string) => Promise<void>;

// The API posts to this address, so only real browser push services are accepted.
const pushHosts = [
  /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/,
];
const text: Record<string, Record<QuizKind, string>> = {
  en: { new: "A new quiz is here. Register now.", quiz: "Your quiz starts soon.", live: "The live quiz lobby is open. Join now." },
  hi: { new: "नई प्रश्नोत्तरी आ गई है। अभी पंजीकरण करें।", quiz: "आपकी प्रश्नोत्तरी जल्द शुरू होगी।", live: "लाइव प्रश्नोत्तरी का प्रतीक्षा कक्ष खुल गया है। अभी जुड़ें।" },
  hinglish: { new: "Naya quiz aa gaya hai. Abhi register karein.", quiz: "Aapka quiz jaldi shuru hoga.", live: "Live quiz ki lobby khul gayi hai. Abhi judein." },
};

const soon: Record<string, string> = { en: "Starting soon.", hi: "जल्द शुरू होगा।", hinglish: "Jaldi shuru hoga." };
const personalText: Record<string, Record<PersonalKind, [title: string, body: string]>> = {
  en: {
    navkar: ["Navkar Mantra", "A quiet minute for the Navkar Mantra."], samayik: ["Samayik", "Time for your 48 minutes of calm."],
    swadhyay: ["Swadhyay", "Read or learn a little today."], chauvihar: ["Chauvihar", "Sunset is near. Finish your food and water in time."],
    pratikraman: ["Pratikraman", "Look back on the day and ask forgiveness."],
  },
  hi: {
    navkar: ["नवकार मंत्र", "नवकार मंत्र के लिए एक शांत पल।"], samayik: ["सामायिक", "आपकी 48 मिनट की सामायिक का समय।"],
    swadhyay: ["स्वाध्याय", "आज थोड़ा पढ़ें या सीखें।"], chauvihar: ["चौविहार", "सूर्यास्त निकट है। भोजन और पानी समय पर पूरा कर लें।"],
    pratikraman: ["प्रतिक्रमण", "दिन को याद करें और क्षमा माँगें।"],
  },
  hinglish: {
    navkar: ["Navkar Mantra", "Navkar Mantra ke liye ek shaant pal."], samayik: ["Samayik", "Aapki 48 minute ki samayik ka samay."],
    swadhyay: ["Swadhyay", "Aaj thoda padhein ya seekhein."], chauvihar: ["Chauvihar", "Suryast paas hai. Bhojan aur paani samay par poora kar lein."],
    pratikraman: ["Pratikraman", "Din ko yaad karein aur kshama maangein."],
  },
};

export function isPushEndpoint(value: string) {
  const url = URL.parse(value);
  return Boolean(url && url.protocol === "https:" && !url.port && !url.username && pushHosts.some((host) => host.test(url.hostname)));
}

export function readPushConfig(env: NodeJS.ProcessEnv) {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = env;
  if (!publicKey && !privateKey && !subject) return undefined;
  if (!publicKey || !privateKey || !subject) throw new Error("Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT together.");
  return { publicKey, privateKey, subject };
}

export function createPushSender(config: NonNullable<ReturnType<typeof readPushConfig>>): SendPush {
  return async ({ endpoint, p256dh, auth }, payload) => {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
      vapidDetails: config, TTL: 900, timeout: 5_000,
    });
  };
}

export function createReminders(database: Pool, publicKey: string, send: SendPush) {
  // Sends each message once and forgets devices that no longer exist.
  async function deliver(messages: Message[]) {
    const outcomes = await Promise.allSettled(messages.map((message) => send(message, JSON.stringify({
      title: message.title, body: message.body, path: `${message.locale === "hi" ? "" : `/${message.locale}`}/#${message.view}`, tag: message.tag,
    }))));
    const expired = messages.filter((_, index) => {
      const outcome = outcomes[index];
      return outcome.status === "rejected" && [404, 410].includes((outcome.reason as { statusCode?: number })?.statusCode ?? 0);
    }).map(({ endpoint }) => endpoint);
    if (expired.length) await database.query("DELETE FROM push_subscriptions WHERE endpoint = ANY($1)", [expired]);
    return outcomes.filter(({ status }) => status === "fulfilled").length;
  }

  // Marked as sent for the day first, so several API servers never send the same one twice.
  async function sendPersonal() {
    const { rows } = await database.query<Subscription & { kind: PersonalKind }>(`
      WITH due AS (
        SELECT r.account_id, r.kind, (now() AT TIME ZONE r.timezone)::date AS today FROM personal_reminders r
        WHERE extract(epoch FROM (now() AT TIME ZONE r.timezone)::time) / 60 - r.minute BETWEEN 0 AND 10
          AND r.last_sent_on IS DISTINCT FROM (now() AT TIME ZONE r.timezone)::date
          AND EXISTS (SELECT 1 FROM push_subscriptions p WHERE p.account_id = r.account_id)
        LIMIT 500 FOR UPDATE SKIP LOCKED
      ), claimed AS (
        UPDATE personal_reminders r SET last_sent_on = due.today FROM due WHERE r.account_id = due.account_id AND r.kind = due.kind RETURNING r.account_id, r.kind
      )
      SELECT c.kind, p.endpoint, p.p256dh, p.auth, p.locale FROM claimed c JOIN push_subscriptions p USING (account_id)
    `);
    return deliver(rows.map((due) => {
      const [title, body] = personalText[due.locale][due.kind];
      return { ...due, title, body, view: due.kind === "swadhyay" ? "library" : "home", tag: due.kind };
    }));
  }

  return {
    publicKey,

    // Both answer whether anything changed. The app saves the same subscription again each time it opens.
    async subscribe(accountId: string, { endpoint, p256dh, auth, locale }: Subscription) {
      const { rows: [{ added }] } = await database.query<{ added: boolean }>(`
        WITH before AS (SELECT 1 FROM push_subscriptions WHERE endpoint = $1 AND account_id = $2)
        INSERT INTO push_subscriptions (endpoint, account_id, p256dh, auth, locale) VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (endpoint) DO UPDATE SET account_id = excluded.account_id, p256dh = excluded.p256dh,
          auth = excluded.auth, locale = excluded.locale
        RETURNING NOT EXISTS (SELECT 1 FROM before) AS added
      `, [endpoint, accountId, p256dh, auth, locale]);
      return added;
    },

    async unsubscribe(accountId: string, endpoint: string) {
      const { rowCount } = await database.query("DELETE FROM push_subscriptions WHERE endpoint = $1 AND account_id = $2", [endpoint, accountId]);
      return Boolean(rowCount);
    },

    // Claiming before sending means a reminder can be missed after a crash, but never repeated.
    async sendDue() {
      const { rows } = await database.query<Due>(`
        WITH candidates AS (
          SELECT 'new' AS kind, q.id AS subject_id, q.title, q.translations, p.endpoint, '' AS detail FROM quizzes q CROSS JOIN push_subscriptions p
          WHERE q.status = 'published' AND q.published_at > now() - interval '15 minutes' AND ${eligible("p.account_id")}
            AND NOT EXISTS (SELECT 1 FROM quiz_registrations r WHERE r.quiz_id = q.id AND r.account_id = p.account_id)
          UNION ALL
          SELECT 'quiz', q.id, q.title, q.translations, p.endpoint, '' FROM quizzes q
          JOIN quiz_registrations r ON r.quiz_id = q.id JOIN push_subscriptions p ON p.account_id = r.account_id
          WHERE q.status = 'published' AND q.opens_at BETWEEN now() - interval '2 minutes' AND now() + make_interval(mins => q.remind_minutes)
            AND ${eligible("p.account_id")}
          UNION ALL
          SELECT 'live', l.id, q.title, q.translations, p.endpoint, '' FROM live_sessions l JOIN quizzes q ON q.id = l.quiz_id CROSS JOIN push_subscriptions p
          WHERE l.status = 'lobby' AND l.created_at > now() - interval '10 minutes' AND ${eligible("p.account_id")}
          UNION ALL
          SELECT 'notice', n.id, n.title, '{}', p.endpoint, left(n.body, 160) FROM notices n CROSS JOIN push_subscriptions p
          WHERE n.publish_at BETWEEN now() - interval '15 minutes' AND now() AND ${reaches("p.account_id")}
          UNION ALL
          SELECT 'event', n.id, n.title, '{}', p.endpoint, '' FROM notices n CROSS JOIN push_subscriptions p
          WHERE n.event_at BETWEEN now() AND now() + interval '1 hour' AND n.publish_at < now() - interval '15 minutes' AND ${reaches("p.account_id")}
          UNION ALL
          SELECT 'absence', a.id, a.child, '{}', p.endpoint, a.date FROM (${absences}) a JOIN push_subscriptions p USING (account_id)
          WHERE a.status = 'absent' AND a.shown AND a.at > now() - interval '20 minutes'
          UNION ALL
          -- Only a phone that was told about the absence hears about the correction.
          SELECT 'absence_fix', a.id, a.child, '{}', p.endpoint, a.date FROM (${absences}) a JOIN push_subscriptions p USING (account_id)
          WHERE a.status IS DISTINCT FROM 'absent' AND a.at > now() - interval '20 minutes'
            AND EXISTS (SELECT 1 FROM reminder_deliveries d WHERE d.kind = 'absence' AND d.subject_id = a.id AND d.endpoint = p.endpoint)
        ), due AS (
          -- Sent ones are left out before the limit, or a large audience would never get past the first 500.
          SELECT * FROM candidates c WHERE NOT EXISTS (
            SELECT 1 FROM reminder_deliveries d WHERE d.kind = c.kind AND d.subject_id = c.subject_id AND d.endpoint = c.endpoint)
          ORDER BY array_position(ARRAY['live', 'absence_fix', 'absence', 'quiz', 'event', 'notice', 'new'], kind) LIMIT 500
        ), claimed AS (
          INSERT INTO reminder_deliveries (kind, subject_id, endpoint) SELECT kind, subject_id, endpoint FROM due
          ON CONFLICT DO NOTHING RETURNING kind, subject_id, endpoint
        )
        SELECT c.kind, c.subject_id AS "subjectId", d.title, d.translations AS titles, d.detail, p.endpoint, p.p256dh, p.auth, p.locale FROM claimed c
        JOIN due d USING (kind, subject_id, endpoint) JOIN push_subscriptions p USING (endpoint)
      `);
      const sent = await deliver(rows.map((due) => {
        // The same tag, so a correction takes the place of the notice on the phone.
        if (due.kind === "absence" || due.kind === "absence_fix") {
          return { ...due, ...absencePush(due.locale, due.title, due.detail, due.kind === "absence_fix"), tag: due.subjectId, view: "notices" };
        }
        return {
          ...due, title: due.titles[due.locale]?.title || due.title, tag: due.subjectId, view: due.kind === "notice" || due.kind === "event" ? "notices" : "quizzes",
          body: due.kind === "notice" ? due.detail : due.kind === "event" ? soon[due.locale] : text[due.locale][due.kind],
        };
      }));
      return sent + await sendPersonal();
    },
  };
}

export type Reminders = ReturnType<typeof createReminders>;
