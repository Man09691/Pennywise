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
  temperature = 0.2,
  maxTokens = 300,
  timeoutMs = 5000,
}) {
  const key = String(apiKey || "").trim();
  if (!key || !model) {
    return { ok: false, retryable: true, reason: "no_cfg" };
  }

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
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
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errTxt = (await res.text()).slice(0, 140);
      console.error(
        `[llm:${provider}] HTTP ${res.status}:`,
        errTxt
      );
      return {
        ok: false,
        retryable: true,
        status: res.status,
      };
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
