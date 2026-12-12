import { chat as ollamaChat } from "./ollamaClient.js";
import { compatChat } from "./openaiCompat.js";
import {
  getGroqKeys,
  getGeminiKeys,
  tryWithRotation,
} from "../keyPool.js";

const GROQ_BASE = "https://api.groq.com/openai/v1";
const GEMINI_BASE =
  "https://generativelanguage.googleapis.com/v1beta/openai";
const DEF_GROQ_MODEL = "qwen/qwen3.8-27b";
const DEF_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DAILY_LIMIT = 300;
const PER_PROVIDER_MS = 5000;
const TOTAL_MAX_MS = 8000;

let dayStamp = "";
let dayCalls = 0;

function withinDailyCap() {
  const today = new Date().toISOString().slice(0, 10);
  if (dayStamp !== today) {
    dayStamp = today;
    dayCalls = 0;
  }
  if (dayCalls >= DAILY_LIMIT) return false;
  dayCalls++;
  return true;
}

function canUseOllama() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.OLLAMA_ENABLED === "true"
  );
}

function getOrder(customOrder) {
  const def = canUseOllama()
    ? "groq,gemini,ollama"
    : "groq,gemini";
  const raw = customOrder || process.env.LLM_ORDER || def;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((n) => n && (n !== "ollama" || canUseOllama()));
}

async function callPool(
  provider,
  label,
  baseUrl,
  keys,
  model,
  opts,
  timeoutMs
) {
  try {
    return await tryWithRotation(
      keys,
      (apiKey) =>
        compatChat({
          provider,
          baseUrl,
          apiKey,
          model,
          ...opts,
          timeoutMs,
        }),
      label
    );
  } catch (err) {
    return {
      ok: false,
      retryable: true,
      reason: err.message,
    };
  }
}

async function callOne(name, opts, timeoutMs) {
  if (name === "ollama") {
    const msg = await ollamaChat({ ...opts, timeoutMs });
    return msg
      ? { ok: true, message: msg }
      : { ok: false, retryable: true };
  }
  if (name === "groq") {
    return callPool(
      "groq",
      "Groq",
      GROQ_BASE,
      getGroqKeys(),
      process.env.GROQ_MODEL || DEF_GROQ_MODEL,
      opts,
      timeoutMs
    );
  }
  if (name === "gemini") {
    return callPool(
      "gemini",
      "Gemini",
      GEMINI_BASE,
      getGeminiKeys(),
      process.env.GEMINI_MODEL || DEF_GEMINI_MODEL,
      opts,
      timeoutMs
    );
  }
  return { ok: false, retryable: true };
}

/**
 * Call LLM providers in order within 5s/8s timeouts.
 */
export async function chat(opts) {
  if (!withinDailyCap()) {
    console.warn("LLM_UNAVAILABLE: daily cap reached");
    return null;
  }

  const deadline = Date.now() + TOTAL_MAX_MS;
  for (const name of getOrder(opts?.order)) {
    const rem = deadline - Date.now();
    if (rem <= 100) break;
    const ms = Math.min(PER_PROVIDER_MS, rem);
    console.log("trying provider:", name);
    const res = await callOne(name, opts, ms);
    if (res.ok) {
      console.log("provider:", name);
      return res.message;
    }
    if (!res.retryable) break;
  }

  console.warn("LLM_UNAVAILABLE: all providers failed");
  return null;
}
