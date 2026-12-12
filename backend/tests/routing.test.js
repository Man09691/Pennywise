import assert from "node:assert/strict";
import { fastRules } from "../services/ai/fastRules.js";

const cases = [
  ["Am I over budget?", "getBudgetStatus", undefined],
  ["Am I within my budget?", "getBudgetStatus", undefined],
  ["Am I over budget on food?", "getBudgetStatus", "food"],
  ["What is my budget for food?", "getCategoryBudget"],
  ["Total spent in November", "getMonthly"],
  ["What is my balance?", "getSummary"],
  ["Who won the cricket match?", null],
  ["asdf", null],
];

for (const [q, expected, expCat] of cases) {
  const got = fastRules(q);
  if (expected === null) {
    assert.equal(got, null, `Expected null: ${q}`);
    console.log("PASS:", q, "-> null");
    continue;
  }
  assert.ok(got, `Expected rule match: ${q}`);
  assert.equal(got.plan, expected, `Plan mismatch: ${q}`);
  if (expected === "getBudgetStatus") {
    assert.equal(got.category, expCat, q);
  }
  console.log("PASS:", q, "->", got.plan);
}
console.log("ALL 8 ROUTING TESTS PASSED");
