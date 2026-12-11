const WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  ek: 1,
  do: 2,
  teen: 3,
  single: 1,
};

const WORD_ALT = Object.keys(WORDS).join("|");
const RE_TOP_CAT =
  /\btop\s+(?:spending\s+)?categor(?:y|ies)\b/i;
const RE_TX_DIGIT =
  /\b(?:last|recent)\s+(\d+)\s+transactions?\b/i;
const RE_TX_WORD1 = new RegExp(
  `\\b(?:last|recent)\\s+(${WORD_ALT})\\s+transactions?\\b`,
  "i"
);
const RE_TX_WORD2 = new RegExp(
  `\\b(${WORD_ALT})\\s+(?:last|recent)\\s+transactions?\\b`,
  "i"
);
const RE_TX_ONE = /\b(?:last|recent)\s+transaction\b/i;
const RE_TX_MANY = /\b(?:last|recent)\s+transactions\b/i;
const RE_TX_PLAIN = /\bshow\s+my\s+transactions?\b/i;
const RE_MONTHLY = new RegExp(
  "\\b(?:is\\s+mahine\\s+kitna\\s+kharcha|" +
    "monthly\\s+expense|this\\s+month\\s+expense)\\b",
  "i"
);
const RE_SUMMARY = new RegExp(
  "\\b(?:balance\\s+kitna\\s+hai|" +
    "what\\s+is\\s+my\\s+balance|my\\s+balance)\\b",
  "i"
);
const RE_GENERAL_BAL = new RegExp(
  "\\b(?:sheet|define|meaning)\\b|" +
    "kya\\s+hota\\s+hai|kya\\s+hai\\s+balance\\s+sheet",
  "i"
);
const RE_CAT_PE = /\b([a-z0-9_-]+)\s+pe\s+kitna\b/i;
const RE_GREET = /^(?:hi|hello|hey|namaste)\b[!.\s]*$/i;

function clampLimit(n) {
  return Math.min(100, Math.max(1, n));
}

function matchTxLimit(txt) {
  const dm = txt.match(RE_TX_DIGIT);
  if (dm) return clampLimit(Number(dm[1]));

  const w1 = txt.match(RE_TX_WORD1);
  if (w1) return clampLimit(WORDS[w1[1].toLowerCase()]);

  const w2 = txt.match(RE_TX_WORD2);
  if (w2) return clampLimit(WORDS[w2[1].toLowerCase()]);

  if (RE_TX_ONE.test(txt)) return 1;
  if (RE_TX_MANY.test(txt)) return 10;
  if (RE_TX_PLAIN.test(txt)) return 10;
  return null;
}

/**
 * Match deterministic fast-path plans with word bounds.
 */
export function fastRules(msg) {
  const txt = String(msg || "").trim();
  if (!txt) return null;

  if (RE_GREET.test(txt)) return { plan: "greeting" };
  if (RE_TOP_CAT.test(txt)) {
    return { plan: "getTopCategories" };
  }
  const limit = matchTxLimit(txt);
  if (limit !== null) {
    return { plan: "getTransactions", limit };
  }
  if (RE_MONTHLY.test(txt)) return { plan: "getMonthly" };
  if (RE_GENERAL_BAL.test(txt)) {
    return { plan: "getDefinition", term: txt };
  }
  if (RE_SUMMARY.test(txt)) return { plan: "getSummary" };
  const cm = txt.match(RE_CAT_PE);
  if (cm) {
    return {
      plan: "getCategoryTotal",
      category: cm[1].toLowerCase(),
    };
  }
  return null;
}
