function parseKeys(...sources) {
  for (const s of sources) {
    const raw = String(s || "").trim();
    if (!raw) continue;
    const list = raw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (list.length) return list;
  }
  return [];
}

export function getGroqKeys() {
  return parseKeys(
    process.env.GROQ_API_KEYS,
    process.env.GROQ_API_KEY,
    [
      process.env.GROQ_API_KEY_1,
      process.env.GROQ_API_KEY_2,
      process.env.GROQ_API_KEY_3,
    ].join(",")
  );
}

export function getGeminiKeys() {
  return parseKeys(
    process.env.GEMINI_API_KEYS,
    process.env.GEMINI_API_KEY,
    [
      process.env.GEMINI_API_KEY_1,
      process.env.GEMINI_API_KEY_2,
      process.env.GEMINI_API_KEY_3,
    ].join(",")
  );
}

function maskKey(key) {
  const s = String(key || "").trim();
  if (!s) return "xxxx";
  return `${s.slice(0, 4)}xxxx`;
}

function getStatus(err) {
  return err?.status || err?.statusCode || 0;
}

const RE_ROTATE = new RegExp(
  "\\b(?:429|401|403)\\b|quota|rate[\\s_-]?limit",
  "i"
);

function isRotatable(err) {
  const st = getStatus(err);
  if (st === 429 || st === 401 || st === 403) {
    return true;
  }
  return RE_ROTATE.test(String(err?.message || ""));
}

/**
 * Try API keys from index 0, rotating on auth/quota.
 */
export async function tryWithRotation(
  keys,
  fn,
  label = "API"
) {
  const list = Array.isArray(keys)
    ? keys.filter(Boolean)
    : [];
  if (!list.length) {
    throw new Error(`${label}: no API keys configured`);
  }
  let lastErr;
  for (let i = 0; i < list.length; i++) {
    const key = list[i];
    try {
      return await fn(key, i);
    } catch (err) {
      if (!isRotatable(err)) throw err;
      lastErr = err;
      const code = getStatus(err) || err?.message || "err";
      const tag = maskKey(key);
      const next =
        i + 1 < list.length
          ? `, trying key ${i + 2}`
          : "";
      console.warn(
        `${label} key ${i + 1} (${tag}) failed ` +
          `${code}${next}`
      );
    }
  }
  throw lastErr;
}
