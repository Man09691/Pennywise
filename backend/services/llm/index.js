import { chat as ollamaChat } from "./ollamaClient.js";
import { compatChat } from "./openaiCompat.js";

const GROQ_BASE = "https://api.groq.com/openai/v1";
const GEMINI_BASE =
  "https://generativelanguage.googleapis.com/v1beta/openai";
const DAILY_LIMIT = 300;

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

function getOrder() {
  const def =
    process.env.NODE_ENV === "production"
      ? "groq,gemini"
      : "ollama";
  const raw = process.env.LLM_ORDER || def;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

async function callOne(name, opts) {
  if (name === "ollama") {
    const msg = await ollamaChat(opts);
    return msg
      ? { ok: true, message: msg }
      : { ok: false, retryable: true };
  }
  if (name === "groq") {
    return compatChat({
      provider: "groq",
      baseUrl: GROQ_BASE,
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL,
      ...opts,
    });
  }
  if (name === "gemini") {
    return compatChat({
      provider: "gemini",
      baseUrl: GEMINI_BASE,
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
      ...opts,
    });
  }
  return { ok: false, retryable: true };
}

/**
 * Call configured LLM providers in LLM_ORDER fallback chain.
 */
export async function chat(opts) {
  if (!withinDailyCap()) {
    console.warn("LLM_UNAVAILABLE: daily cap reached");
    return null;
  }

  for (const name of getOrder()) {
    const res = await callOne(name, opts);
    if (res.ok) return res.message;
    if (!res.retryable) break;
  }

  console.warn("LLM_UNAVAILABLE: all providers failed");
  return null;
}
