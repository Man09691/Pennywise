function fmtRs(n) {
  const num = Number(n) || 0;
  return `₹${num.toLocaleString("en-IN")}`;
}

export function greetTpl() {
  return (
    "Hello! I am Pennywise AI. Ask me about your " +
    "top categories, monthly expenses, balance, or " +
    "recent transactions."
  );
}

export function topCategoriesTpl(items) {
  if (!items.length) {
    return "No expense transactions found yet.";
  }
  const lines = items.map(
    (c, i) => `${i + 1}. ${c.name}: ${fmtRs(c.total)}`
  );
  return [
    `Top ${items.length} spending categories:`,
    ...lines,
  ].join("\n");
}

export function transactionsTpl(
  rows,
  requested,
  totalAvailable
) {
  if (!rows.length) {
    return "No transactions found.";
  }
  const hasTotal =
    totalAvailable !== undefined && totalAvailable !== null;
  const head =
    rows.length < requested && hasTotal
      ? `Showing ${rows.length} transactions ` +
        `(total available: ${totalAvailable}):`
      : `Showing ${rows.length} transactions:`;
  const lines = rows.map((t) => {
    const lbl = t.note || t.title || "Item";
    return (
      `- ${t.date} | ${t.category} | ` +
      `${lbl} | ${fmtRs(t.amount)}`
    );
  });
  return [head, ...lines].join("\n");
}

export function monthlyTpl(sum, month) {
  const inc = fmtRs(sum?.totalIncome);
  const exp = fmtRs(sum?.totalExpense);
  const bal = fmtRs(sum?.balance);
  return [
    `Monthly summary (${month}):`,
    `- Income: ${inc}`,
    `- Expense: ${exp}`,
    `- Balance: ${bal}`,
  ].join("\n");
}

export function summaryTpl(sum, month) {
  const inc = fmtRs(sum?.totalIncome);
  const exp = fmtRs(sum?.totalExpense);
  const bal = fmtRs(sum?.balance);
  return [
    `Balance summary (${month}):`,
    `- Balance: ${bal}`,
    `- Income: ${inc}`,
    `- Expense: ${exp}`,
  ].join("\n");
}

export function categoryTotalTpl(cat, total, month) {
  const name = cat.charAt(0).toUpperCase() + cat.slice(1);
  return `Spending on ${name} (${month}): ${fmtRs(total)}`;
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
    return topCategoriesTpl(facts.topCategories);
  }
  return (
    "Pennywise AI is unavailable right now. Ask for " +
    "top categories, monthly expense, balance, or " +
    "recent transactions for instant stats."
  );
}
