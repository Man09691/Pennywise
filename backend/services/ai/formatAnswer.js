const JSON_FALLBACK =
  "Could not format that reply. Please ask again.";

const MAX_LEN = 800;
const MORE_TAIL = "\n\nAsk for more details if needed.";

function safeCut(txt, limit) {
  if (txt.length <= limit) return txt;
  let end = limit;
  while (end > 0 && /[\d.,₹]/.test(txt[end])) {
    end--;
  }
  const space = txt.lastIndexOf(" ", end);
  if (space > limit * 0.6) end = space;
  return txt.slice(0, end).trimEnd();
}

/**
 * Format final assistant answer without breaking numbers.
 */
export function formatAnswer(ans) {
  const txt = String(ans || "").trim();
  if (txt.startsWith("{") || txt.startsWith("[")) {
    return JSON_FALLBACK;
  }
  if (txt.length > MAX_LEN) {
    return safeCut(txt, MAX_LEN) + MORE_TAIL;
  }
  return txt;
}
