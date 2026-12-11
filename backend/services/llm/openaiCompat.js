const RETRY_CODES = new Set([429, 500, 502, 503, 504]);

/**
 * Call an OpenAI-compatible chat endpoint (Groq/Gemini).
 */
export async function compatChat({
  provider,
  baseUrl,
  apiKey,
  model,
  messages,
  format = undefined,
  timeoutMs = 5000,
}) {
  if (!apiKey || !model) {
    return { ok: false, retryable: true, reason: "no_cfg" };
  }

  const body = {
    model,
    messages,
    temperature: 0.2,
    max_tokens: 150,
  };
  if (format) {
    body.response_format = { type: "json_object" };
  }

  try {
    const url = `${baseUrl}/chat/completions`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const retryable = RETRY_CODES.has(res.status);
      console.error(
        `[llm:${provider}] HTTP ${res.status}`
      );
      return { ok: false, retryable, status: res.status };
    }

    const data = await res.json();
    const msg = data?.choices?.[0]?.message;
    if (!msg?.content) {
      return {
        ok: false,
        retryable: true,
        reason: "empty",
      };
    }
    return {
      ok: true,
      message: {
        role: msg.role || "assistant",
        content: msg.content,
      },
    };
  } catch (err) {
    console.error(`[llm:${provider}] fail:`, err.message);
    return {
      ok: false,
      retryable: true,
      reason: err.message,
    };
  }
}
