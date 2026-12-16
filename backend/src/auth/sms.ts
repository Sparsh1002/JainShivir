import type { DeliverCode } from "./service.js";

export function readSmsConfig(env: NodeJS.ProcessEnv) {
  const accountSid = env.TWILIO_ACCOUNT_SID;
  const authToken = env.TWILIO_AUTH_TOKEN;
  const messagingServiceSid = env.TWILIO_MESSAGING_SERVICE_SID;
  if (!accountSid && !authToken && !messagingServiceSid) return undefined;
  if (!/^AC[a-f0-9]{32}$/i.test(accountSid ?? "") || !authToken || !/^MG[a-f0-9]{32}$/i.test(messagingServiceSid ?? "")) {
    throw new Error("SMS requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_MESSAGING_SERVICE_SID.");
  }
  return { accountSid: accountSid!, authToken, messagingServiceSid: messagingServiceSid! };
}

export function createSmsDelivery(config: NonNullable<ReturnType<typeof readSmsConfig>>): DeliverCode {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}/Messages.json`;
  const authorization = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`;
  return async (_challengeId, code, phone) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization },
      body: new URLSearchParams({
        To: phone,
        MessagingServiceSid: config.messagingServiceSid,
        Body: `Your Jain Shivir verification code is ${code}. It expires in 5 minutes. Do not share it.`,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error("SMS provider did not accept the message.");
  };
}
