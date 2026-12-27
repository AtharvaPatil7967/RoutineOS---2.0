export function providerConfig() {
  if (process.env.AI_EXTERNAL_ENABLED !== "1") return null;
  const provider =
    process.env.AI_PROVIDER ||
    (process.env.OPENAI_API_KEY ? "openai" : "gemini");
  if (!["openai", "gemini"].includes(provider)) return null;
  const google = provider === "gemini";
  const key = google ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY;
  if (
    !key ||
    !process.env.AI_MODEL ||
    ![process.env.AI_MODEL, process.env.AI_FALLBACK_MODEL].every(
      (x) => !x || /^[a-zA-Z0-9._-]{1,96}$/.test(x),
    )
  )
    return null;
  return {
    key,
    provider,
    model: process.env.AI_MODEL,
    url: google
      ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"
      : "https://api.openai.com/v1/chat/completions",
  };
}
// Process-local counters only. Never log payloads, user identity or credentials.
export const providerUsage = { reported: 0, tokens: 0 };
function recordUsage(data: { usage?: { total_tokens?: number } }) {
  const n = data.usage?.total_tokens;
  if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0) {
    providerUsage.reported++;
    providerUsage.tokens += n;
  }
}
export interface Turn {
  role: "system" | "user" | "assistant";
  content: string;
}
export async function completion(
  messages: Turn[],
  options: Record<string, unknown>,
  signal: AbortSignal,
) {
  const config = providerConfig();
  if (!config) throw new Error("Live AI requires a server provider key.");
  if (JSON.stringify(messages).length > 12000)
    throw Error("Provider context limit");
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(25000)]);
  for (const model of new Set(
    [config.model, process.env.AI_FALLBACK_MODEL].filter(Boolean),
  )) {
    const response = await fetch(config.url, {
      method: "POST",
      cache: "no-store",
      signal: deadline,
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + config.key,
      },
      body: JSON.stringify({
        model,
        messages,
        ...(config.provider === "openai"
          ? {
              max_completion_tokens: 1400,
              ...(model === "gpt-6-luna" ? { reasoning_effort: "none" } : {}),
            }
          : { max_tokens: 1400 }),
        ...options,
      }),
    });
    if (response.ok) return response;
    await response.body?.cancel();
    if (![400, 404, 503].includes(response.status)) break;
  }
  throw new Error(
    "The AI provider is unavailable. Check the server model, key and quota.",
  );
}
export async function structuredCall(
  messages: Turn[],
  name: string,
  parameters: object,
  signal: AbortSignal,
) {
  const response = await completion(
    messages,
    {
      tools: [{ type: "function", function: { name, parameters } }],
      tool_choice: { type: "function", function: { name } },
    },
    signal,
  );
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let raw = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      raw += value;
      if (raw.length > 32768) throw Error("Provider limit");
    }
  } finally {
    await reader.cancel();
  }
  const payload = JSON.parse(raw);
  const calls = payload.choices?.[0]?.message?.tool_calls;
  if (payload.choices?.length !== 1 || calls?.length !== 1)
    throw Error("Unsupported selection");
  const call = calls[0]?.function;
  recordUsage(payload);
  if (call?.name !== name || typeof call.arguments !== "string")
    throw new Error("The provider returned an incomplete request.");
  return JSON.parse(call.arguments) as unknown;
}
export async function* streamText(messages: Turn[], signal: AbortSignal) {
  const response = await completion(messages, { stream: true }, signal);
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let buffer = "",
    size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("The provider stream ended early.");
      size += value.length;
      if (size > 131072) throw Error("Stream limit");
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") return;
        const chunk = JSON.parse(payload);
        recordUsage(chunk);
        const choice = chunk.choices?.[0];
        if (choice?.delta?.content) yield String(choice.delta.content);
        if (choice?.finish_reason === "stop") return;
      }
    }
  } finally {
    await reader.cancel();
  }
}
