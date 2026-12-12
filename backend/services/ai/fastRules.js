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

const MONTHS = [
  ["01", "January", ["january", "jan"]],
  ["02", "February", ["february", "feb"]],
  ["03", "March", ["march", "mar"]],
  ["04", "April", ["april", "apr"]],
  ["05", "May", ["may"]],
  ["06", "June", ["june", "jun"]],
  ["07", "July", ["july", "jul"]],
  ["08", "August", ["august", "aug"]],
  ["09", "September", ["september", "sept", "sep"]],
  ["10", "October", ["october", "oct"]],
  ["11", "November", ["november", "nov"]],
  ["12", "December", ["december", "dec"]],
];

const WORD_ALT = Object.keys(WORDS).join("|");
const RE_TOP_CAT =
  /\btop\s+(?:spending\s+)?categor(?:y|ies)\b/i;
const RE_CAT_WORD = /\bcategor(?:y|ies)\b/i;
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
const RE_SPEND_MONTH = new RegExp(
  "\\b(?:how\\s+much\\s+did\\s+i\\s+spend\\s+" +
    "this\\s+month|my\\s+spend\\s+this\\s+month|" +
    "total\\s+spent\\s+this\\s+month|" +
    "this\\s+month\\s+spend)\\b",
  "i"
);
const RE_MONTHLY = new RegExp(
  "\\b(?:total\\s+(?:spent|spend|expense|spending|" +
    "income|earned|earnings)|monthly\\s+expense|" +
    "this\\s+month\\s+expense|" +
    "is\\s+mahine\\s+kitna\\s+kharcha)\\b",
  "i"
);
const RE_SUMMARY = new RegExp(
  "\\b(?:balance\\s+kitna\\s+hai|" +
    "what\\s+is\\s+my\\s+balance|my\\s+balance)\\b",
  "i"
);
const RE_COMPARE = new RegExp(
  "\\b(?:compar(?:e|ison)\\b.*\\bmonth|" +
    "last\\s+(?:two|2)\\s+months)\\b",
  "i"
);
const BUDGET_WORD = /\bbudgets?\b/i;
const STATUS_WORD = new RegExp(
  "\\b(?:over|under|within|exceed|left|remaining|" +
    "status|cross|on\\s+track)\\b",
  "i"
);
const RE_BAD_CAT = new Set([
  "budget",
  "budgets",
  "status",
  "my",
  "this",
  "all",
  "track",
  "limit",
  "month",
]);
const RE_MONTH_STRIP = new RegExp(
  "(?:\\b(?:in|for|of|at|on)\\s+)?\\b(?:" +
    "this\\s+month|last\\s+month|" +
    "january|jan|february|feb|march|mar|april|apr|" +
    "may|june|jun|july|jul|august|aug|september|" +
    "sept|sep|october|oct|november|nov|december|" +
    "dec|20\\d{2})\\b",
  "gi"
);
const RE_STATUS_CAT = new RegExp(
  "\\b(?:on|for|of|in)\\s+(?:(?:the|a|an)\\s+)?" +
    "([a-z0-9_-]+(?:\\s+[a-z0-9_-]+){0,2})\\b",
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
const RE_INCOME = new RegExp(
  "\\b(?:income|kamai|earnings|incoming|received)\\b",
  "i"
);
const RE_EXPENSE = new RegExp(
  "\\b(?:expense|spending|kharcha|kharch|spent|" +
    "debit|paid)\\b",
  "i"
);
const RE_GREET = /^(?:hi|hello|hey|namaste)\b[!.\s]*$/i;

export function parseType(txt) {
  const s = String(txt || "");
  if (RE_INCOME.test(s)) return "income";
  if (RE_EXPENSE.test(s)) return "expense";
  return "expense";
}

export function parseMonthName(txt) {
  const s = String(txt || "");
  const ym = s.match(/\b(20\d{2})\b/);
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  const year = ym ? Number(ym[1]) : ist.getUTCFullYear();

  for (const [mm, full, aliases] of MONTHS) {
    const alt = aliases.join("|");
    const re = new RegExp(`\\b(?:${alt})\\b`, "i");
    if (re.test(s)) {
      return {
        matched: true,
        month: `${year}-${mm}`,
        monthNum: Number(mm),
        year,
        label: `${full} ${year}`,
      };
    }
  }

  const curNum = ist.getUTCMonth() + 1;
  const curPad = String(curNum).padStart(2, "0");
  const curFull = MONTHS[curNum - 1][1];
  return {
    matched: false,
    month: `${year}-${curPad}`,
    monthNum: curNum,
    year,
    label: `${curFull} ${year}`,
  };
}

export function parseCategory(txt) {
  const clean = String(txt || "")
    .replace(RE_MONTH_STRIP, " ")
    .replace(/[?!.,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const m = clean.match(RE_STATUS_CAT);
  if (!m) return undefined;
  const cat = stripArt(m[1]);
  if (!cat || RE_BAD_CAT.has(cat)) return undefined;
  return cat;
}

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

function normMsg(msg) {
  return String(msg || "")
    .trim()
    .toLowerCase()
    .replace(/[?.!]+$/g, "")
    .trim();
}

/**
 * Match deterministic fast-path plans with word bounds.
 */
export function fastRules(msg) {
  const txt = normMsg(msg);
  if (!txt) return null;

  if (RE_GREET.test(txt)) return { plan: "greeting" };
  if (RE_COMPARE.test(txt)) {
    return { plan: "compareMonths" };
  }

  const mInfo = parseMonthName(txt);
  const txType = parseType(txt);
  const hasInc = RE_INCOME.test(txt);
  if (
    RE_TOP_CAT.test(txt) ||
    (RE_CAT_WORD.test(txt) &&
      (mInfo.matched || hasInc)) ||
    (hasInc && mInfo.matched)
  ) {
    return {
      plan: "getTopCategories",
      month: mInfo.month,
      label: mInfo.label,
      type: txType,
    };
  }
  const limit = matchTxLimit(txt);
  if (limit !== null) {
    return { plan: "getTransactions", limit };
  }
  if (BUDGET_WORD.test(txt) && STATUS_WORD.test(txt)) {
    return {
      plan: "getBudgetStatus",
      tool: "getBudgetStatus",
      year: mInfo.year,
      month: mInfo.monthNum,
      monthStr: mInfo.month,
      category: parseCategory(txt),
    };
  }
  const bCat = RE_BUDGET_CAT(txt);
  if (bCat) {
    return {
      plan: "getCategoryBudget",
      category: bCat,
      month: mInfo.month,
    };
  }
  if (RE_SPEND_MONTH.test(txt)) {
    return {
      plan: "getSpendThisMonth",
      month: mInfo.month,
    };
  }
  if (RE_MONTHLY.test(txt)) {
    return { plan: "getMonthly", month: mInfo.month };
  }
  if (RE_GENERAL_BAL.test(txt)) {
    return { plan: "getDefinition", term: txt };
  }
  if (RE_SUMMARY.test(txt)) {
    return { plan: "getSummary", month: mInfo.month };
  }
  const cm = txt.match(RE_CAT_PE);
  if (cm) {
    return {
      plan: "getCategoryTotal",
      category: stripArt(cm[1]),
      month: mInfo.month,
    };
  }
  return null;
}
