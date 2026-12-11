const RAW_URL =
  process.env.OLLAMA_URL || "http://localhost:11434";
const BASE_URL = RAW_URL.replace(/\/+$/, "");
const CHAT_URL = BASE_URL.endsWith("/api/chat")
  ? BASE_URL
  : `${BASE_URL}/api/chat`;
const MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";
const KEEP_ALIVE = "10m";

const BASE_OPTS = {
  temperature: 0.2,
  num_ctx: 2048,
  num_predict: 120,
};

function logStats(label, data) {
  const loadMs = Math.round(
    (data.load_duration || 0) / 1e6
  );
  const pTok = data.prompt_eval_count || 0;
  const pMs = Math.round(
    (data.prompt_eval_duration || 0) / 1e6
  );
  const gTok = data.eval_count || 0;
  const gMs = Math.round((data.eval_duration || 0) / 1e6);
  const tokS =
    gMs > 0 ? Number(((gTok * 1000) / gMs).toFixed(1)) : 0;

  console.log(
    `[ollama:${label}] load_ms=${loadMs} ` +
      `prompt_tokens=${pTok} prompt_ms=${pMs} ` +
      `gen_tokens=${gTok} gen_ms=${gMs} tok_s=${tokS}`
  );
}

/**
 * Call Ollama chat once with fixed options and no retries.
 */
export async function chat({
  label = "chat",
  messages,
  tools = undefined,
  format = undefined,
  timeoutMs = 15000,
}) {
  try {
    const res = await fetch(CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools,
        format,
        stream: false,
        keep_alive: KEEP_ALIVE,
        options: BASE_OPTS,
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }

    const data = await res.json();
    logStats(label, data);
    return data.message || null;
  } catch (err) {
    console.error(`[ollama:${label}] fail:`, err.message);
    return null;
  }
}
