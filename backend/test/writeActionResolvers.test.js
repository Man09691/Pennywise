import test from "node:test";
import assert from "node:assert/strict";

import { resolveDate } from "../services/ai/writeActions/dateResolver.js";
import { resolveType } from "../services/ai/writeActions/typeResolver.js";
import { resolveCategory } from "../services/ai/writeActions/categoryResolver.js";
import { validateDraft } from "../services/ai/writeActions/draftValidator.js";

const referenceDate = new Date("2026-10-09T20:00:00+05:30");

const categories = [
  { name: "Food", type: "expense", isDefault: true, isDeleted: false },
  { name: "Health", type: "expense", isDefault: true, isDeleted: false },
  { name: "Bills", type: "expense", isDefault: true, isDeleted: false },
  { name: "Income", type: "income", isDefault: true, isDeleted: false },
  { name: "Travel", type: "expense", isDefault: false, isDeleted: false },
  { name: "Old Category", type: "expense", isDeleted: true },
];

test("date resolver uses fixed India reference date", () => {
  assert.equal(
    resolveDate("today", { referenceDate }).dateISO,
    "2026-10-09"
  );

  assert.equal(
    resolveDate("yesterday", { referenceDate }).dateISO,
    "2026-10-08"
  );

  assert.equal(
    resolveDate("", { referenceDate }).dateISO,
    "2026-10-09"
  );
});

test("date resolver supports numeric dates and rejects impossible dates", () => {
  assert.equal(
    resolveDate("03/10/2026", { referenceDate }).dateISO,
    "2026-10-03"
  );

  assert.equal(
    resolveDate("2026-02-30", { referenceDate }).status,
    "unresolved"
  );
});

test("type resolver infers expense and income", () => {
  assert.equal(resolveType("I spent 500").type, "expense");
  assert.equal(resolveType("salary received").type, "income");
  assert.equal(resolveType("Add a transaction").status, "missing");
});

test("category resolver prefers exact match", () => {
  const result = resolveCategory("Food", {
    categories,
    type: "expense",
  });

  assert.equal(result.status, "exact");
  assert.equal(result.category.name, "Food");
});

test("category resolver uses alias only when target exists", () => {
  const result = resolveCategory("groceries", {
    categories,
    type: "expense",
  });

  assert.equal(result.status, "alias");
  assert.equal(result.category.name, "Food");
});

test("category suggestion is not auto-selected", () => {
  const result = resolveCategory("Snacks", {
    categories,
    type: "expense",
    modelSuggestion: "Food",
  });

  assert.equal(result.status, "suggested");
  assert.equal(result.category.name, "Food");
});

test("unknown category returns available categories", () => {
  const result = resolveCategory("Space Travel", {
    categories,
    type: "expense",
  });

  assert.equal(result.status, "not_found");
  assert.equal(result.category, null);
  assert.ok(result.availableCategories.some((c) => c.name === "Food"));
  assert.ok(!result.availableCategories.some((c) => c.name === "Old Category"));
});

test("validator returns missing fields in required order", () => {
  const result = validateDraft(
    {},
    { categories, referenceDate }
  );

  assert.deepEqual(result.missing, [
    "amount",
    "type",
    "category",
    "paymentMethod",
  ]);
});

test("validator infers type and defaults missing date", () => {
  const result = validateDraft(
    {
      amount: "500",
      category: "Food",
      paymentMethod: "upi",
      title: "Lunch",
    },
    {
      categories,
      referenceDate,
      typeHint: "I spent money",
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.data.amount, 500);
  assert.equal(result.data.type, "expense");
  assert.equal(result.data.paymentMethod, "UPI");
  assert.equal(result.data.dateISO, "2026-10-09");
});

test("validator rejects zero, non-finite, and over-limit amounts", () => {
  for (const amount of [0, "abc", Infinity, 10_000_001]) {
    const result = validateDraft(
      {
        amount,
        type: "expense",
        category: "Food",
        paymentMethod: "Cash",
      },
      { categories, referenceDate }
    );

    assert.equal(result.valid, false);
    assert.ok(result.missing.includes("amount"));
  }
});

test("wrong-type category is not accepted", () => {
  const result = validateDraft(
    {
      amount: 500,
      type: "expense",
      category: "Income",
      paymentMethod: "Cash",
    },
    { categories, referenceDate }
  );

  assert.equal(result.valid, false);
  assert.ok(result.missing.includes("category"));
});