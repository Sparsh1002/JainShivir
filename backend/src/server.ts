import { buildApp } from "./app.js";
import { createAttendance } from "./attendance/service.js";
import { fixedDemoOtpEnabled, localAuthEnabled, localDelivery } from "./auth/local.js";
import { createAuthService } from "./auth/service.js";
import { createSmsDelivery, readSmsConfig } from "./auth/sms.js";
import { createSmtpDelivery, readEmailAuthConfig } from "./auth/smtp.js";
import { createChildAccess } from "./children/access.js";
import { readConfig } from "./config.js";
import { openDatabase } from "./database.js";
import { createParentLinks } from "./parent-links/service.js";
import { createStaffAccess } from "./staff-roles/service.js";
import { createTap } from "./tap/service.js";

const config = readConfig();
const database = openDatabase();

function configureAuth() {
  const mode = process.env.SHIVIR_AUTH_MODE;
  const fixedDemoOtp = fixedDemoOtpEnabled(process.env, config.host, config.webOrigins);
  const onDeliveryError = () => console.warn("OTP delivery could not be confirmed.");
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
const app = buildApp({
  webOrigins: config.webOrigins,
  trustedProxies: config.trustedProxies,
  logger: true,
  auth,
  childAccess: auth && database ? createChildAccess(database) : undefined,
  parentLinks: auth && database ? createParentLinks(database) : undefined,
  staffAccess: auth && database ? createStaffAccess(database) : undefined,
  attendance: auth && database ? createAttendance(database) : undefined,
  tap: auth && database ? createTap(database) : undefined,
  checkDatabase: database && (async () => {
    await database.query("SELECT id FROM public.shivirs LIMIT 0");
    if (auth) {
      await database.query("SELECT token_hash, email_verified_at FROM public.auth_sessions LIMIT 0");
      await database.query("SELECT destination, channel, signup_notice_version, resend_after, registration_birth_date, profile_token_hash FROM public.auth_otp_challenges LIMIT 0");
      await database.query("SELECT account_id FROM public.account_profiles LIMIT 0");
      if (auth.phoneEnabled) await database.query("SELECT phone FROM public.auth_phone_identities LIMIT 0");
      await database.query("SELECT account_id FROM public.platform_super_admins LIMIT 0");
      if (auth.mode === "email") await database.query("SELECT source_hash FROM public.auth_request_limits LIMIT 0");
      await database.query("SELECT code_hash FROM public.parent_invitations LIMIT 0");
      await database.query("SELECT child_id FROM public.effective_parent_child_links LIMIT 0");
      await database.query("SELECT revision FROM public.attendance_marks LIMIT 0");
      await database.query("SELECT revision FROM public.tap_marks LIMIT 0");
    }
  }),
});

if (database) {
  database.on("error", () => app.log.warn("PostgreSQL closed an idle connection."));
  app.addHook("onClose", () => database.end());
}

async function shutdown() {
  try {
    await app.close();
  } catch (error) {
    app.log.error(error);
    process.exitCode = 1;
  }
}

try {
  await app.listen({ host: config.host, port: config.port });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  app.log.error(error);
  process.exitCode = 1;
  await shutdown();
}
