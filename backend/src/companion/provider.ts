export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
type AiConfig = { baseUrl: string; apiKey: string; model: string; messageLimit: number; resetHours: number };
export type AiProvider = {
  messageLimit: number; resetHours: number;
  stream(messages: ChatMessage[], signal: AbortSignal, maxLength?: number): AsyncGenerator<string>;
};

function wholeNumber(env: NodeJS.ProcessEnv, name: string, fallback: number, max: number) {
  const raw = env[name]?.trim();
  const value = Number(raw ? raw : fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`${name} must be a whole number from 1 to ${max}.`);
  return value;
}

// Any service with an OpenAI-style chat endpoint works, including Gemini, Groq, and a local Ollama.
export function readAiConfig(env: NodeJS.ProcessEnv): AiConfig | undefined {
  // Compose may pass empty strings for unset optional vars — treat them as absent.
  const baseUrl = env.AI_BASE_URL?.trim() || undefined;
  const apiKey = env.AI_API_KEY?.trim() || undefined;
  const model = env.AI_MODEL?.trim() || undefined;
  if (!baseUrl && !apiKey && !model) return undefined;
  if (!baseUrl || !apiKey || !model) throw new Error("Set AI_BASE_URL, AI_API_KEY, and AI_MODEL together.");
  const url = URL.parse(baseUrl);
  const local = url?.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (!url || (url.protocol !== "https:" && !local) || url.username || url.search) {
    throw new Error("AI_BASE_URL must be an HTTPS address, or HTTP on this machine.");
  }
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""), apiKey, model,
    messageLimit: wholeNumber(env, "AI_MESSAGE_LIMIT", 12, 1_000), resetHours: wholeNumber(env, "AI_RESET_HOURS", 8, 168),
  };
}

export function createAiProvider({ baseUrl, apiKey, model, messageLimit, resetHours }: AiConfig): AiProvider {
  return {
    messageLimit, resetHours,
    async *stream(messages, signal, maxLength = 6_000) {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, stream: true }),
      });
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw new Error(`The AI service answered with status ${response.status}.`);
      }
      const decoder = new TextDecoder();
      let waiting = "";
      let length = 0;
      for await (const chunk of response.body) {
        waiting += decoder.decode(chunk as Uint8Array, { stream: true });
        const lines = waiting.split("\n");
        waiting = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") return;
          const text = (JSON.parse(data) as { choices?: { delta?: { content?: string | null } }[] }).choices?.[0]?.delta?.content;
          if (!text) continue;
          length += text.length;
          yield text;
          // Leaving the loop also closes the connection, so a runaway reply stops costing money.
          if (length > maxLength) return;
        }
      }
    },
  };
}
