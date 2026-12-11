const EXPENSE_WORDS = [
  "expense",
  "spent",
  "spend",
  "bought",
  "paid",
];

const INCOME_WORDS = [
  "income",
  "salary",
  "earned",
  "received",
];

function containsWord(text, word) {
  return new RegExp(`\\b${word}\\b`, "i").test(text);
}

export function resolveType(input) {
  const text = String(input ?? "").trim().toLowerCase();

  if (!text) {
    return {
      status: "missing",
      type: null,
    };
  }

  // Explicit type words get priority.
  if (containsWord(text, "expense")) {
    return { status: "resolved", type: "expense", source: "explicit" };
  }

  if (containsWord(text, "income")) {
    return { status: "resolved", type: "income", source: "explicit" };
  }

  const expenseFound = EXPENSE_WORDS.some((word) =>
    containsWord(text, word)
  );

  const incomeFound = INCOME_WORDS.some((word) =>
    containsWord(text, word)
  );

  if (expenseFound && incomeFound) {
    return { status: "ambiguous", type: null };
  }

  if (expenseFound) {
    return { status: "resolved", type: "expense", source: "inferred" };
  }

  if (incomeFound) {
    return { status: "resolved", type: "income", source: "inferred" };
  }

  return { status: "missing", type: null };
}