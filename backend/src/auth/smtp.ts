import nodemailer from "nodemailer";
import { normalizeEmail } from "./email.js";
import type { DeliverCode } from "./service.js";

export function readEmailAuthConfig(env: NodeJS.ProcessEnv, webOrigins: string[]) {
  const rawKey = env.SHIVIR_AUTH_KEY ?? "";
  const key = Buffer.from(rawKey, "base64url");
  if (key.length !== 32 || key.toString("base64url") !== rawKey) {
    throw new Error("Email auth requires SHIVIR_AUTH_KEY, a base64url-encoded 32-byte key.");
  }
  if (!webOrigins.length || webOrigins.some((origin) => !origin.startsWith("https://"))) {
    throw new Error("Email auth requires HTTPS WEB_ORIGINS.");
  }
  const host = env.SMTP_HOST?.trim();
  const port = env.SMTP_PORT ?? "587";
  const user = env.SMTP_USER;
  const pass = env.SMTP_PASSWORD;
  const from = normalizeEmail(env.SMTP_FROM ?? "", "email");
  if (!host || !user || !pass || !from || !["465", "587"].includes(port)) {
    throw new Error("Email auth requires SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, and port 465 or 587.");
  }
  return { key, host, port: Number(port), user, pass, from };
}

export function createSmtpDelivery(config: ReturnType<typeof readEmailAuthConfig>): DeliverCode {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port === 587,
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 4_000,
    greetingTimeout: 4_000,
    socketTimeout: 6_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return async (_challengeId, code, email) => {
    const result = await transport.sendMail({
      from: { name: "Jain Shivir", address: config.from },
      to: { name: "", address: email },
      subject: "Your Jain Shivir verification code",
      text: `Your Jain Shivir verification code is ${code}.\n\nIt expires in 5 minutes. If you did not request it, you can ignore this email.`,
    });
    if (!result.accepted.length) throw new Error("SMTP did not accept the message.");
  };
}
