const JSON_FALLBACK =
  "Could not format that reply. Please ask again.";

const MAX_LEN = 800;
const MORE_TAIL = "\n\nAsk for more details if needed.";
const FILLER_RE =
  /^(?:here is|here's|sorry|i hope this helps)[^\n]*\n+/i;

function safeCut(txt, limit) {
  if (txt.length <= limit) return txt;
  let end = limit;
  while (end > 0 && /[\d.,]/.test(txt[end])) {
    end--;
  }
  const space = txt.lastIndexOf(" ", end);
  if (space > limit * 0.6) end = space;
  return txt.slice(0, end).trimEnd();
}

function normMoney(txt) {
  return txt.replace(/₹\s*([\d,]+)/g, (_, num) => {
    const n = Number(num.replace(/,/g, ""));
    if (!Number.isFinite(n)) return `Rs ${num}`;
    return `Rs ${n.toLocaleString("en-IN")}`;
  });
}

/**
 * Strip markdown symbols while keeping - and 1. lists.
 */
export function stripMarkdown(text) {
  return String(text || "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*\*\s+/gm, "- ")
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/**
 * Clean LLM/template output to uniform English format.
 */
export function formatAnswer(ans) {
  let txt = String(ans || "").trim();
  if (txt.startsWith("{") || txt.startsWith("[")) {
    return JSON_FALLBACK;
  }
  txt = txt.replace(FILLER_RE, "").trim();
  txt = stripMarkdown(txt);
  txt = normMoney(txt);
  if (txt.length > MAX_LEN) {
    return safeCut(txt, MAX_LEN) + MORE_TAIL;
  }
  return txt;
}
