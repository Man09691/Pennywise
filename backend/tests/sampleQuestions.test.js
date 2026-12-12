import assert from "node:assert/strict";
import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/User.js";
import { fastRules } from "../services/ai/fastRules.js";
import { runAgent } from "../services/ai/agent.js";

dotenv.config();

const OOS =
  "I can help with budget, transactions, categories, " +
  "balance and compare last two months. " +
  "Please ask one of these.";

const aliasCases = [
  ["How much did I spend this month?", "getSpendThisMonth"],
  [
    "HOW MUCH DID I SPEND THIS MONTH?!",
    "getSpendThisMonth",
  ],
  ["my spend this month", "getSpendThisMonth"],
  ["total spent this month", "getSpendThisMonth"],
  ["this month spend", "getSpendThisMonth"],
  ["Show my top categories", "getTopCategories"],
  ["top categories", "getTopCategories"],
  ["top spending categories", "getTopCategories"],
  ["Am I over budget?", "getBudgetStatus"],
  ["over budget", "getBudgetStatus"],
  ["budget over", "getBudgetStatus"],
  ["did i cross budget", "getBudgetStatus"],
];

for (const [q, expected] of aliasCases) {
  const got = fastRules(q);
  assert.ok(got, `Missing rule: ${q}`);
  assert.equal(got.plan, expected, `Wrong plan: ${q}`);
}
console.log("ALIAS RULES PASS:", aliasCases.length);

// Simulate LLM unavailable to prove DB answers still run
process.env.NODE_ENV = "production";
process.env.GROQ_API_KEYS = "";
process.env.GEMINI_API_KEYS = "";
process.env.GROQ_API_KEY = "";
process.env.GEMINI_API_KEY = "";

await mongoose.connect(process.env.MONGO_URI, {
  tls: true,
  tlsAllowInvalidCertificates: true,
  family: 4,
});

try {
  const demo = await User.findOne({
    email: "demo@pennywise.com",
  }).lean();
  const uid = String(demo._id);

  const q1 = await runAgent(
    "How much did I spend this month?",
    { userId: uid }
  );
  assert.notEqual(q1.answer, OOS);
  assert.match(
    q1.answer,
    /^You spent Rs [\d,]+ this month\.$/
  );
  console.log("Q1 PASS:", q1.answer);

  const q2Dec = await runAgent("Show my top categories", {
    userId: uid,
  });
  assert.notEqual(q2Dec.answer, OOS);
  console.log("Q2 DEC PASS:", q2Dec.answer);

  const q2Nov = await runAgent(
    "top categories at november",
    { userId: uid }
  );
  assert.notEqual(q2Nov.answer, OOS);
  assert.ok(
    q2Nov.answer.includes("1. Shopping - Rs 3,200")
  );
  assert.ok(q2Nov.answer.includes("2. Food - Rs 2,880"));
  assert.ok(q2Nov.answer.includes("3. Bills - Rs 2,849"));
  assert.ok(!q2Nov.answer.includes("4."));
  console.log("Q2 NOV TOP 3 PASS:", q2Nov.answer);

  const q3 = await runAgent("Am I over budget?", {
    userId: uid,
  });
  assert.notEqual(q3.answer, OOS);
  assert.ok(q3.answer.includes("Food: Rs 0 of Rs 2,000"));
  console.log("Q3 PASS:", q3.answer);
} finally {
  await mongoose.disconnect();
}
