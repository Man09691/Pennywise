const PENNY_KEYS = [
  "spent",
  "kharcha",
  "expense",
  "income",
  "kamai",
  "balance",
  "transaction",
  "month",
  "category",
  "food",
  "budget",
  "kitna",
];

const GEN_KEYS = [
  "what is",
  "kaise",
  "explain",
  "meaning",
  "kya hai",
  "how to",
];

const RE_DEF = new RegExp(
  "\\b(?:sheet|define|meaning)\\b|" +
    "kya\\s+hota\\s+hai|kya\\s+hai\\s+balance\\s+sheet",
  "i"
);

/**
 * Fast keyword intent router to skip 1 LLM call.
 */
export function fastIntent(msg) {
  const txt = String(msg || "").toLowerCase();

  if (RE_DEF.test(txt)) {
    return "GENERAL";
  }
  if (PENNY_KEYS.some((k) => txt.includes(k))) {
    return "PENNYWISE";
  }
  if (GEN_KEYS.some((k) => txt.includes(k))) {
    return "GENERAL";
  }
  return null;
}
