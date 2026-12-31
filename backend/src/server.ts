import { buildApp } from "./app.js";
import { createAttendance } from "./attendance/service.js";
import { fixedDemoOtpEnabled, localAuthEnabled, localDelivery } from "./auth/local.js";
import { createAuthService } from "./auth/service.js";
import { createSmsDelivery, readSmsConfig } from "./auth/sms.js";
import { createSmtpDelivery, readEmailAuthConfig } from "./auth/smtp.js";
import { createChildAccess } from "./children/access.js";
import { createAiProvider, readAiConfig } from "./companion/provider.js";
import { createCompanion } from "./companion/service.js";
import { createEar, readListenConfig } from "./companion/listen.js";
import { createSpeech, readSpeechConfig } from "./companion/speech.js";
import { readCacheSeconds, readCompanionHistorySecret, readConfig } from "./config.js";
import { openDatabase } from "./database.js";
import { createAudit } from "./audit/service.js";
import { describeError } from "./logs/scrub.js";
import { createLogs } from "./logs/service.js";
import { createLibrary } from "./modules/library.js";
import { createNotices } from "./modules/notices.js";
import { createStandings } from "./modules/standings.js";
import { createLive } from "./modules/live.js";
import { createQuizExport } from "./modules/quiz-export.js";
import { createQuizzes } from "./modules/quizzes.js";
import { createPushSender, createReminders, readPushConfig } from "./modules/reminders.js";
import { createShivirAdmin } from "./modules/shivirs.js";
import { createParentLinks } from "./parent-links/service.js";
import { createPractice } from "./practice/service.js";
import { createProfiles } from "./profile/service.js";
import { createProgramme } from "./programme/service.js";
import { createRosterExport } from "./daily-roster/export.js";
import { createDashboard } from "./dashboard/service.js";
import { createFeedback } from "./feedback/service.js";
import { closeRedis, connectRedis, openRedis } from "./redis.js";
import { createShivirSetup } from "./shivir-setup/service.js";
import { createStaffAccess } from "./staff-roles/service.js";
import { createTap } from "./tap/service.js";

const config = readConfig();
const database = openDatabase();
const redis = openRedis();
if (redis) {
  try {
    await connectRedis(redis);
  } catch (error) {
    await closeRedis(redis);
    throw new Error(`REDIS_URL is set but Redis is unreachable: ${error instanceof Error ? error.message : error}`);
  }
}

// Warned about once a minute at most, because a database that is away would fill the server's own log.
let warned = 0;
const logs = database && createLogs(database, {
  version: (process.env.APP_VERSION || process.env.npm_package_version || "dev").slice(0, 40),
  onError() {
    if (Date.now() - warned < 60_000) return;
    warned = Date.now();
    app.log.warn("The usage and technical records could not be saved.");
  },
});
// Says it on the server's own log, and keeps the reason with the request it belongs to.
const failed = (service: string, message: string) => (error?: unknown) => {
  app.log.warn(message);
  logs?.failed(service, error);
};

function configureAuth() {
  const mode = process.env.SHIVIR_AUTH_MODE;
  const fixedDemoOtp = fixedDemoOtpEnabled(process.env, config.host, config.webOrigins);
  const onDeliveryError = failed("code_delivery", "OTP delivery could not be confirmed.");
  if (!mode) return undefined;
  if (mode === "local") {
    if (localAuthEnabled(process.env, config.host, config.webOrigins, Boolean(database)) && database) {
      const inbox = localDelivery();
      return createAuthService(database, inbox, { deliverPhone: inbox, onDeliveryError, fixedDemoOtp });
    }
    return undefined;
  }
  if (mode !== "email") throw new Error("SHIVIR_AUTH_MODE must be local or email.");
  if (!database) throw new Error("Email auth requires a configured database.");

  const email = readEmailAuthConfig(process.env, config.webOrigins);
  const sms = readSmsConfig(process.env);
  return createAuthService(database, createSmtpDelivery(email), {
    mode, key: email.key, deliverPhone: sms ? createSmsDelivery(sms) : undefined, onDeliveryError,
  });
}

const auth = configureAuth();
const push = readPushConfig(process.env);
const reminders = auth && database && push ? createReminders(database, push.publicKey, createPushSender(push)) : undefined;
const ai = readAiConfig(process.env);
const voice = readSpeechConfig(process.env);
const listening = readListenConfig(process.env);
const audit = auth && database ? createAudit(database, failed("activity_log", "The activity log could not be saved and will be retried.")) : undefined;
const feedback = auth && database ? createFeedback(database) : undefined;
const live = auth && database ? createLive(database, failed("live_quiz", "A live quiz update failed and will be retried."), undefined, redis) : undefined;
const historySecret = readCompanionHistorySecret(process.env);
const app = buildApp({
  feedback,
  webOrigins: config.webOrigins,
  trustedProxies: config.trustedProxies,
  logger: true,
  logs,
  redis,
  auth,
  childAccess: auth && database ? createChildAccess(database) : undefined,
  parentLinks: auth && database ? createParentLinks(database) : undefined,
  staffAccess: auth && database ? createStaffAccess(database) : undefined,
  attendance: auth && database ? createAttendance(database) : undefined,
  tap: auth && database ? createTap(database) : undefined,
  modules: auth && database && live ? {
    shivirAdmin: createShivirAdmin(database), library: createLibrary(database), quizzes: createQuizzes(database), quizExport: createQuizExport(database),
    standings: createStandings(database, readCacheSeconds(process.env), redis), notices: createNotices(database), audit,
    live, reminders,
    dashboard: createDashboard(database),
  } : undefined,
  profiles: auth && database ? createProfiles(database) : undefined,
  practice: auth && database ? createPractice(database) : undefined,
  programme: auth && database ? createProgramme(database) : undefined,
  rosterExport: auth && database ? createRosterExport(database) : undefined,
  setup: auth && database ? createShivirSetup(database) : undefined,
  companion: auth && database ? createCompanion(database, ai && createAiProvider(ai), {
    secret: historySecret, redis, onError: failed("ai", "The AI service failed. The study notes were used."),
  }) : undefined,
  speech: voice && createSpeech(voice, failed("voice", "The voice service failed. The phone's own voice was used."), undefined, redis),
  ear: listening ? createEar(listening, failed("listening", "The listening service failed. The browser listens instead.")) : undefined,
  checkRedis: redis && (async () => { await redis.ping(); }),
  // Cheap probe only — schema columns are checked once at boot below so Caddy/Docker health checks stay light.
  checkDatabase: database && (async () => { await database.query("SELECT 1"); }),
});

if (database) {
  await database.query("SELECT id FROM public.shivirs LIMIT 0");
  if (auth) {
    await database.query("SELECT token_hash, email_verified_at FROM public.auth_sessions LIMIT 0");
    await database.query("SELECT destination, channel, signup_notice_version, resend_after, registration_birth_date, profile_token_hash FROM public.auth_otp_challenges LIMIT 0");
    await database.query("SELECT account_id, about FROM public.account_profiles LIMIT 0");
    await database.query("SELECT account_id, sadhana_days, jaap_days FROM public.account_practice LIMIT 0");
    await database.query("SELECT account_id, preferences, language, theme FROM public.account_preferences LIMIT 0");
    await database.query("SELECT version FROM public.account_photos LIMIT 0");
    await database.query("SELECT day, practice_ids FROM public.companion_days LIMIT 0");
    await database.query("SELECT used FROM public.companion_usage LIMIT 0");
    await database.query("SELECT topics FROM public.companion_memory LIMIT 0");
    await database.query("SELECT registered_at FROM public.quiz_registrations LIMIT 0");
    await database.query("SELECT request_id, outcome, detail FROM public.audit_events LIMIT 0");
    await database.query("SELECT fault FROM logs.technical_records LIMIT 0");
    if (auth.phoneEnabled) await database.query("SELECT phone FROM public.auth_phone_identities LIMIT 0");
    await database.query("SELECT account_id FROM public.platform_super_admins LIMIT 0");
    if (auth.mode === "email") await database.query("SELECT source_hash FROM public.auth_request_limits LIMIT 0");
    await database.query("SELECT checked_at FROM public.refused_child_links LIMIT 0");
    await database.query("SELECT guardian_name, school_class FROM public.children LIMIT 0");
    await database.query("SELECT version FROM public.child_photos LIMIT 0");
    await database.query("SELECT changes FROM public.child_changes LIMIT 0");
    await database.query("SELECT child_id FROM public.effective_parent_child_links LIMIT 0");
    await database.query("SELECT revision FROM public.attendance_marks LIMIT 0");
    await database.query("SELECT revision FROM public.tap_marks LIMIT 0");
    await database.query("SELECT starts_at FROM public.live_sessions LIMIT 0");
    await database.query("SELECT starts_at FROM public.programme_items LIMIT 0");
    await database.query("SELECT code FROM public.hidden_tap_types LIMIT 0");
    await database.query("SELECT client_id FROM public.feedback LIMIT 0");
  }
}

// Opens the lobby of a live quiz before its time, starts it, and carries on when nobody is connected.
if (live) {
  const timer = setInterval(() => void live.tick().catch(failed("live_quiz", "Live quizzes could not be moved on.")), 5_000);
  app.addHook("onClose", async () => clearInterval(timer));
}

if (reminders) {
  const timer = setInterval(() => void reminders.sendDue().catch(failed("reminders", "Reminders could not be sent.")), 30_000);
  app.addHook("onClose", async () => clearInterval(timer));
}

if (database) {
  database.on("error", () => failed("database", "PostgreSQL closed an idle connection.")());
  app.addHook("onClose", () => database.end());
}

if (redis) {
  app.addHook("onClose", () => closeRedis(redis));
}

// Closing runs in reverse order, so the last events are saved before the database above goes away.
if (logs) {
  const save = () => Promise.all([audit?.flush(), logs.flush()]);
  const removeOld = () => void Promise.all([
    audit?.removeOld(), feedback?.removeOld(), logs.removeOld(), auth?.removeExpired(),
  ]).catch(failed("cleaning", "Old records could not be removed."));
  const flush = setInterval(() => void save(), 1_000);
  // Also soon after a start, because a server that restarts every day would never reach six hours.
  const first = setTimeout(removeOld, 60_000);
  const clean = setInterval(removeOld, 6 * 3_600_000);
  app.addHook("onClose", async () => {
    clearInterval(flush);
    clearTimeout(first);
    clearInterval(clean);
    await save();
  });
} else if (auth) {
  const removeOld = () => void auth.removeExpired().catch(failed("cleaning", "Old auth rows could not be removed."));
  const first = setTimeout(removeOld, 60_000);
  const clean = setInterval(removeOld, 6 * 3_600_000);
  app.addHook("onClose", async () => {
    clearTimeout(first);
    clearInterval(clean);
  });
}

async function shutdown() {
  try {
    await app.close();
  } catch (error) {
    app.log.error(error);
    process.exitCode = 1;
  }
}

// The last resort. After an error nobody caught, the server saves why and stops, so it can start again cleanly.
process.once("uncaughtException", (error) => {
  app.log.fatal({ err: error }, "The server stopped because of an unexpected error.");
  logs?.technical({ source: "server", kind: "error", route: "crash", ...describeError(error) });
  setTimeout(() => process.exit(1), 5_000).unref();
  void Promise.resolve(logs?.flush()).finally(() => process.exit(1));
});

try {
  await app.listen({ host: config.host, port: config.port });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
  await shutdown();
}
