import { isIP } from "node:net";

const localWebOrigins = "http://localhost:3000,http://127.0.0.1:3000";

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const rawPort = env.PORT ?? "4000";
  const port = Number(rawPort);

  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number between 1 and 65535.");
  }

  const webOrigins = (env.WEB_ORIGINS ?? localWebOrigins).split(",").map((entry) => {
    const origin = entry.trim();
    const url = URL.parse(origin);

    if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== origin) {
      throw new Error("WEB_ORIGINS must contain comma-separated HTTP(S) origins without paths or trailing slashes.");
    }

    return url.origin;
  });
  const trustedProxies = env.TRUSTED_PROXIES?.trim() ? env.TRUSTED_PROXIES.split(",").map((ip) => ip.trim()) : [];
  if (trustedProxies.some((ip) => !isIP(ip))) {
    throw new Error("TRUSTED_PROXIES must contain only explicit proxy IP addresses.");
  }

  return {
    host: env.HOST ?? "127.0.0.1",
    port,
    webOrigins: [...new Set(webOrigins)],
    trustedProxies,
  };
}
