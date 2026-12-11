const NUM_RE = /\d+(?:,\d{3})*(?:\.\d+)?/g;
const OID_RE = /^[a-f0-9]{24}$/i;

function addFromStr(str, set) {
  const clean = String(str || "").replace(/,/g, "");
  const matches = clean.match(/\d+(?:\.\d+)?/g) || [];
  for (const m of matches) {
    set.add(String(Number(m)));
    set.add(m);
  }
}

function walk(val, set) {
  if (val === null || val === undefined) return;
  if (typeof val === "number") {
    set.add(String(val));
    return;
  }
  if (typeof val === "string") {
    if (OID_RE.test(val)) return;
    addFromStr(val, set);
    return;
  }
  if (Array.isArray(val)) {
    for (const item of val) walk(item, set);
    return;
  }
  if (typeof val === "object") {
    for (const [k, v] of Object.entries(val)) {
      if (k === "_id" || k === "user") continue;
      walk(v, set);
    }
  }
}

export function collectAllowed(toolData, userMsg) {
  const allowed = new Set();
  walk(toolData, allowed);
  addFromStr(userMsg, allowed);
  return allowed;
}

/**
 * Return fallback template if LLM invents any number.
 */
export function guardNumbers(text, toolData, msg, tpl) {
  const allowed = collectAllowed(toolData, msg);
  const raw = String(text || "");
  const found = raw.match(NUM_RE) || [];
  for (const item of found) {
    const norm = item.replace(/,/g, "");
    const numStr = String(Number(norm));
    if (!allowed.has(norm) && !allowed.has(numStr)) {
      console.log("numberGuard blocked:", item);
      return tpl;
    }
  }
  return raw;
}
