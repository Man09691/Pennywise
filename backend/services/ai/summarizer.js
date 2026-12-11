function parseData(result) {
  const txt = result?.content?.[0]?.text;
  if (typeof txt === "string") {
    try {
      return JSON.parse(txt);
    } catch {
      return null;
    }
  }
  return result;
}

function pickTx(tx) {
  const cat = tx?.category?.name || tx?.category || "Other";
  const rawDt =
    tx?.date instanceof Date
      ? tx.date.toISOString()
      : String(tx?.date || "");
  const dt = rawDt.slice(0, 10);
  const rawNote = tx?.note || tx?.title || "";
  return {
    date: dt,
    category: cat,
    title: tx?.title || "",
    note: String(rawNote).slice(0, 30),
    amount: tx?.amount ?? 0,
    type: tx?.type || "expense",
  };
}

/**
 * Shrink fields, not rows, for transaction payloads.
 */
export function shrinkResult(toolName, result, reqCount) {
  if (toolName !== "get_transactions" || result?.isError) {
    return result;
  }

  const data = parseData(result);
  if (!Array.isArray(data?.transactions)) {
    return result;
  }

  const list = data.transactions;
  const rows = list.map(pickTx);
  return {
    requested: reqCount ?? list.length,
    returned: rows.length,
    transactions: rows,
  };
}
