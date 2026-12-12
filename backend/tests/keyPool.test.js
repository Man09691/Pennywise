import assert from "node:assert/strict";
import {
  getGroqKeys,
  getGeminiKeys,
  tryWithRotation,
} from "../services/keyPool.js";
import { runAgent } from "../services/ai/agent.js";

// Test 1: ["bad1","bad2","good3"] with 429 -> good3
let tries = 0;
const res1 = await tryWithRotation(
  ["bad1", "bad2", "good3"],
  async (key) => {
    tries++;
    if (key !== "good3") {
      const e = new Error("rate limit");
      e.status = 429;
      throw e;
    }
    return `ok:${key}`;
  },
  "Groq"
);
assert.equal(res1, "ok:good3");
assert.equal(tries, 3);
console.log("MOCK1 PASS: tries=", tries, "res=", res1);

// Test 1b: Next call restarts from key 1
let firstTried = null;
await tryWithRotation(
  ["bad1", "good2"],
  async (k) => {
    if (!firstTried) firstTried = k;
    if (k === "bad1") {
      const e = new Error("quota");
      e.status = 429;
      throw e;
    }
    return "ok";
  },
  "Groq"
);
assert.equal(firstTried, "bad1");
console.log("MOCK1B PASS: restarted at key 1");

// Test 1c: Non-rotatable 500 throws immediately
let nonRotTries = 0;
await assert.rejects(async () => {
  await tryWithRotation(
    ["k1", "k2"],
    async () => {
      nonRotTries++;
      const e = new Error("server fail");
      e.status = 500;
      throw e;
    },
    "Groq"
  );
}, /server fail/);
assert.equal(nonRotTries, 1);
console.log("MOCK1C PASS: 500 threw at try 1");

// Test 2: All 6 keys fail 429 -> template fallback
process.env.NODE_ENV = "production";
process.env.LLM_ORDER = "groq,gemini";
process.env.GROQ_API_KEYS = "gsk_f1,gsk_f2,gsk_f3";
process.env.GEMINI_API_KEYS = "AIza_1,AIza_2,AIza_3";
assert.equal(getGroqKeys().length, 3);
assert.equal(getGeminiKeys().length, 3);

const origFetch = globalThis.fetch;
const seq = [];
globalThis.fetch = async (url, opts) => {
  const auth = opts?.headers?.Authorization || "";
  const key = auth.replace("Bearer ", "");
  seq.push(key);
  return new Response('{"error":"rate limit"}', {
    status: 429,
  });
};

try {
  const r2 = await runAgent("tell me a joke", {
    userId: "mock-user",
  });
  assert.deepEqual(r2.toolsUsed, []);
  assert.ok(r2.answer && r2.answer.length > 0);
  assert.deepEqual(seq, [
    "gsk_f1",
    "gsk_f2",
    "gsk_f3",
    "AIza_1",
    "AIza_2",
    "AIza_3",
  ]);
  console.log("MOCK2 PASS: seq=", seq.join("->"));
  console.log("MOCK2 PASS: ans=", r2.answer);
} finally {
  globalThis.fetch = origFetch;
}
