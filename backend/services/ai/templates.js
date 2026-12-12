function fmtRs(n) {
  const num = Number(n) || 0;
  return `Rs ${num.toLocaleString("en-IN")}`;
}

function fmtMonth(ym) {
  const m = String(ym || "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return m;
  const [y, mo] = m.split("-").map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, 1));
  return dt.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function fmtDate(iso) {
  const s = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const mon = dt.toLocaleString("en-US", {
    month: "short",
    timeZone: "UTC",
  });
  return `${String(d).padStart(2, "0")} ${mon} ${y}`;
}

function capWord(s) {
  const str = String(s || "").trim();
  if (!str) return "";
  const skip = new Set(["and", "or", "of"]);
  return str
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && skip.has(w.toLowerCase())
        ? w.toLowerCase()
        : w.charAt(0).toUpperCase() + w.slice(1)
    )
    .join(" ");
}

export function greetTpl() {
  return (
    "Hello! I am Pennywise AI. Ask me about your " +
    "top categories, monthly expenses, balance, or " +
    "recent transactions."
  );
}

export function budgetCategoryTpl(data, fallbackCat) {
  const cat = capWord(data?.category || fallbackCat);
  if (!data?.found) {
    return `There is no budget set for ${cat}.`;
  }
  const mLabel = fmtMonth(data.month);
  const pct = data.budget > 0
    ? Math.round((data.spent / data.budget) * 100)
    : 0;
  return [
    `Budget for ${cat} (${mLabel}):`,
    `- Budget: ${fmtRs(data.budget)}`,
    `- Spent: ${fmtRs(data.spent)}`,
    `- Remaining: ${fmtRs(data.remaining)}`,
    `- Progress: ${pct}%`,
  ].join("\n");
}

export function budgetStatusTpl(data) {
  const rows = data?.rows || [];
  if (!rows.length) {
    return "No budget is set for this month.";
  }
  const over = rows.filter((r) => r.over).length;
  const unit = over === 1 ? "category" : "categories";
  const head = over > 0
    ? `Yes. Over budget in ${over} ${unit}.`
    : "No. You are within all budgets.";
  const lines = rows.map(
    (r) =>
      `${capWord(r.category)}: ${fmtRs(r.spent)} ` +
      `of ${fmtRs(r.limit)}`
  );
  return [head, ...lines].join("\n");
}

function fmtMonthRow(data) {
  const m = fmtMonth(data?.month);
  const s = data?.summary || {};
  const cnt = data?.count ?? s.count ?? 0;
  return (
    `- ${m}: Income ${fmtRs(s.totalIncome)}, ` +
    `Expense ${fmtRs(s.totalExpense)}, ` +
    `Balance ${fmtRs(s.balance)} (${cnt} tx)`
  );
}

export function compareMonthsTpl(prevData, curData) {
  const pM = fmtMonth(prevData?.month);
  const cM = fmtMonth(curData?.month);
  return [
    `Comparison (${pM} vs ${cM}):`,
    fmtMonthRow(prevData),
    fmtMonthRow(curData),
  ].join("\n");
}

export function topCategoriesTpl(
  items,
  month,
  type = "expense"
) {
  const mLabel = fmtMonth(month);
  const isInc = type === "income";
  if (!items.length) {
    const kind = isInc ? "income" : "expense";
    return mLabel
      ? `No ${kind} transactions found for ${mLabel}.`
      : `No ${kind} transactions found.`;
  }
  const title = isInc
    ? "Top Income Categories"
    : "Top Categories";
  const head = mLabel
    ? `${title} (${mLabel}):`
    : `${title}:`;
  const lines = items.map(
    (c, i) => `${i + 1}. ${c.name} - ${fmtRs(c.total)}`
  );
  return [head, ...lines].join("\n");
}

export function lastTransactionsTpl(
  rows,
  requested,
  totalAvailable
) {
  if (!rows.length) {
    return "No transactions found.";
  }
  const hasTot =
    totalAvailable !== undefined && totalAvailable !== null;
  const n = rows.length;
  const lbl = n === 1 ? "Transaction" : "Transactions";
  const head =
    n < requested && hasTot
      ? `Last ${n} ${lbl} (total available: ` +
        `${totalAvailable}):`
      : `Last ${n} ${lbl}:`;
  const lines = rows.map(
    (t, i) =>
      `${i + 1}. ${fmtDate(t.date)} - ` +
      `${t.category} - ${fmtRs(t.amount)}`
  );
  return [head, ...lines].join("\n");
}

export const transactionsTpl = lastTransactionsTpl;

export function spendThisMonthTpl(sum) {
  const amt = fmtRs(sum?.totalExpense);
  return `You spent ${amt} this month.`;
}

export function monthlyTpl(sum, month) {
  const mLabel = fmtMonth(month);
  return [
    `Monthly Summary (${mLabel}):`,
    `- Income: ${fmtRs(sum?.totalIncome)}`,
    `- Expense: ${fmtRs(sum?.totalExpense)}`,
    `- Balance: ${fmtRs(sum?.balance)}`,
  ].join("\n");
}

export function summaryTpl(sum, month) {
  const mLabel = fmtMonth(month);
  return [
    `Account Balance (${mLabel}):`,
    `- Balance: ${fmtRs(sum?.balance)}`,
    `- Income: ${fmtRs(sum?.totalIncome)}`,
    `- Expense: ${fmtRs(sum?.totalExpense)}`,
  ].join("\n");
}

export function categoryTotalTpl(cat, total, month) {
  const name = capWord(cat);
  const mLabel = fmtMonth(month);
  return [
    `Spending for ${name} (${mLabel}):`,
    `- Spent: ${fmtRs(total)}`,
  ].join("\n");
}

export function definitionTpl(term) {
  const t = String(term || "").toLowerCase();
  if (t.includes("sheet")) {
    return (
      "A balance sheet is a financial statement " +
      "showing assets, liabilities, and equity at a " +
      "point in time. Ask 'what is my balance' for " +
      "your live account balance."
    );
  }
  return (
    "That is a general finance term. Ask 'what is " +
    "my balance' or 'monthly expense' to see your " +
    "Pennywise stats."
  );
}

export function fallbackTpl(facts, month) {
  if (facts?.summary) {
    return monthlyTpl(facts.summary, month);
  }
  if (facts?.topCategories) {
    return topCategoriesTpl(facts.topCategories, month);
  }
  return (
    "Pennywise AI is unavailable right now. Ask for " +
    "top categories, monthly expense, balance, or " +
    "recent transactions for instant stats."
  );
}
