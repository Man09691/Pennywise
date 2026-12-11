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
const CAT_GRP =
  "([a-z0-9_-]+(?:\\s+[a-z0-9_-]+){0,2})";
const RE_BUDGET_FOR = new RegExp(
  "\\bbudget\\s+(?:for|of)\\s+" +
    `(?:(?:the|a|an)\\s+)?${CAT_GRP}\\b`,
  "i"
);
const RE_BUDGET_KA = new RegExp(
  `\\b(?:(?:the|a|an)\\s+)?${CAT_GRP}\\s+` +
    "(?:ka|pe)\\s+budget(?:\\s+kitna)?\\b",
  "i"
);
const RE_CAT_PE = /\b([a-z0-9_-]+)\s+pe\s+kitna\b/i;
const RE_GREET = /^(?:hi|hello|hey|namaste)\b[!.\s]*$/i;

function clampLimit(n) {
  return Math.min(50, Math.max(1, n));
}

function stripArt(s) {
  return String(s || "")
    .trim()
    .replace(/^(?:the|a|an)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function RE_BUDGET_CAT(txt) {
  const m1 = txt.match(RE_BUDGET_FOR);
  if (m1) return stripArt(m1[1]);
  const m2 = txt.match(RE_BUDGET_KA);
  if (m2) return stripArt(m2[1]);
  return null;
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
  const bCat = RE_BUDGET_CAT(txt);
  if (bCat) {
    return { plan: "getCategoryBudget", category: bCat };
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
      category: stripArt(cm[1]),
    };
  }
  return null;
}
