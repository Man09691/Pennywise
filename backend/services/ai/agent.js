import { chat } from "../llm/index.js";
import {
  callDirectTool,
  TOOL_SCHEMAS,
} from "../mcpTools.js";
import { classifyReply } from "./replyClassifier.js";
import { validateToolCall } from "./validator.js";
import { INTENT } from "./intentRouter.js";
import { fastIntent } from "./fastIntent.js";
import { fastRules } from "./fastRules.js";
import { shrinkResult } from "./summarizer.js";
import { formatAnswer } from "./formatAnswer.js";
import { guardNumbers } from "./numberGuard.js";
import { getDataVersion } from "./dataVersion.js";
import {
  greetTpl,
  topCategoriesTpl,
  transactionsTpl,
  monthlyTpl,
  summaryTpl,
  categoryTotalTpl,
  budgetCategoryTpl,
  definitionTpl,
  fallbackTpl,
} from "./templates.js";

const CACHE_TTL = 5 * 60 * 1000;
export const aiCache = new Map();

function parseMcp(res) {
  const txt = res?.content?.[0]?.text;
  if (typeof txt === "string") {
    try {
      return JSON.parse(txt);
    } catch {
      return null;
    }
  }
  return res;
}

function cacheKey(name, args, userId) {
  const uid = String(userId || "anon");
  const ver = getDataVersion(uid);
  if (name === "get_spending_by_category") {
    const m = args?.month || "";
    const t =
      args?.type === "income" ? "income" : "expense";
    return `${uid}:${name}:${m}:${t}:v${ver}`;
  }
  const keys = Object.keys(args || {});
  const scope =
    args?.month && keys.length === 1
      ? args.month
      : JSON.stringify(args || {});
  return `${uid}:${name}:${scope}:v${ver}`;
}

function readCache(key) {
  const hit = aiCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts < CACHE_TTL) return hit.val;
  aiCache.delete(key);
  return null;
}

function writeCache(key, val) {
  if (key && !val?.isError) {
    aiCache.set(key, { val, ts: Date.now() });
  }
}

async function execMcp(name, rawArgs, state) {
  const args = { ...(rawArgs || {}) };
  delete args.userId;
  const reqKey = `${name}:${JSON.stringify(args)}`;
  if (state.reqCache.has(reqKey)) {
    return await state.reqCache.get(reqKey);
  }

  const cKey = cacheKey(name, args, state.userId);
  const cached = readCache(cKey);
  if (cached) {
    console.log("Cache hit:", cKey);
    state.reqCache.set(reqKey, Promise.resolve(cached));
    state.toolsUsed.push(name);
    return cached;
  }

  const useLocalMcp = process.env.USE_LOCAL_MCP === "true";
  let mcpCli = null;
  if (useLocalMcp) {
    mcpCli = await import("../mcp/mcpClient.js");
    await mcpCli.connectMcp();
    if (!state.mcpTools.length) {
      state.mcpTools = await mcpCli.listMcpTools();
    }
  } else if (!state.mcpTools.length) {
    state.mcpTools = TOOL_SCHEMAS;
  }

  const check = validateToolCall(
    { function: { name, arguments: args } },
    state.mcpTools
  );
  if (!check.valid) {
    return { isError: true, error: check.error };
  }

  const lbl = `tool_${name}`;
  console.time(lbl);
  const run = useLocalMcp
    ? mcpCli.callMcpTool(name, check.arguments, {
        userId: state.userId,
        token: state.token,
      })
    : callDirectTool(name, check.arguments, state.userId);
  const p = run
    .then((out) => {
      writeCache(cKey, out);
      return out;
    })
    .finally(() => console.timeEnd(lbl));

  state.reqCache.set(reqKey, p);
  const res = await p;
  state.toolsUsed.push(name);
  return res;
}

function sortTop5Cats(catData) {
  const list = catData?.categories || [];
  return list
    .map((c) => ({
      name: c.category || "Other",
      total: Number(c.amount) || 0,
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
}

async function runFastPlan(plan, curMonth, state) {
  console.time("fast_step");
  try {
    if (plan.plan === "greeting") {
      return greetTpl();
    }
    if (plan.plan === "getTopCategories") {
      const m = plan.month || curMonth;
      const t = plan.type || "expense";
      const res = await execMcp(
        "get_spending_by_category",
        { month: m, type: t },
        state
      );
      const top5 = sortTop5Cats(parseMcp(res));
      return topCategoriesTpl(top5, m, t);
    }
    if (plan.plan === "getTransactions") {
      const res = await execMcp(
        "get_transactions",
        { limit: plan.limit },
        state
      );
      const data = parseMcp(res);
      const shrunk = shrinkResult(
        "get_transactions",
        res,
        plan.limit
      );
      const rows = shrunk.transactions || [];
      const totalAvail = data?.total ?? rows.length;
      return transactionsTpl(rows, plan.limit, totalAvail);
    }
    if (plan.plan === "getMonthly") {
      const m = plan.month || curMonth;
      const res = await execMcp(
        "get_monthly_summary",
        { month: m },
        state
      );
      const data = parseMcp(res);
      return monthlyTpl(data?.summary, m);
    }
    if (plan.plan === "getSummary") {
      const m = plan.month || curMonth;
      const res = await execMcp(
        "get_monthly_summary",
        { month: m },
        state
      );
      const data = parseMcp(res);
      return summaryTpl(data?.summary, m);
    }
    if (plan.plan === "getCategoryBudget") {
      const m = plan.month || curMonth;
      const res = await execMcp(
        "get_budget_status",
        { month: m, category: plan.category },
        state
      );
      const data = parseMcp(res);
      return budgetCategoryTpl(data, plan.category);
    }
    if (plan.plan === "getDefinition") {
      return definitionTpl(plan.term);
    }
    if (plan.plan === "getCategoryTotal") {
      const m = plan.month || curMonth;
      const res = await execMcp(
        "get_spending_by_category",
        { month: m },
        state
      );
      const data = parseMcp(res);
      const cats = data?.categories || [];
      const match = cats.find(
        (c) =>
          c.category?.toLowerCase() === plan.category
      );
      const total = match ? Number(match.amount) || 0 : 0;
      return categoryTotalTpl(plan.category, total, m);
    }
    return null;
  } finally {
    console.timeEnd("fast_step");
  }
}

function cleanHistory(history) {
  return history
    .slice(-4)
    .filter((m) => {
      const c = String(m?.content || "").trim();
      if (!c) return false;
      if (c.startsWith("{") || c.startsWith("[")) {
        return false;
      }
      if (c.includes("Bearer ") || c.includes("eyJ")) {
        return false;
      }
      return m.role === "user" || m.role === "assistant";
    })
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }));
}

function buildFactsPrompt(facts, curDate) {
  const lines = [
    "You are Pennywise AI personal finance assistant.",
    `Today is ${curDate}. Answer in English concisely.`,
    "Never invent numbers not in FACTS or user msg.",
    "Use Rs. Never show raw JSON.",
    "Do NOT use **, *, #, __, markdown. Use plain",
    "text only. Use - for bullets and 1. for numbers.",
  ];
  if (facts) {
    lines.push(`FACTS: ${JSON.stringify(facts)}`);
  }
  return lines.join("\n");
}

export async function runAgent(
  message,
  { userId, token, history = [] } = {}
) {
  console.time("agent_total");
  try {
    console.log("\nInitializing Pennywise AI agent...");
    const curDate = new Date().toISOString().slice(0, 10);
    const curMonth = curDate.slice(0, 7);
    const state = {
      userId,
      token,
      mcpTools: [],
      reqCache: new Map(),
      toolsUsed: [],
    };

    console.time("intent");
    const rule = fastRules(message);
    if (rule) {
      console.timeEnd("intent");
      console.log("FastRule:", rule.plan);
      const answer = await runFastPlan(
        rule,
        curMonth,
        state
      );
      return {
        answer: formatAnswer(answer),
        toolsUsed: state.toolsUsed,
      };
    }

    const fast = fastIntent(message);
    const intent = fast || INTENT.GENERAL;
    console.timeEnd("intent");
    console.log("Intent:", intent);

    const isPenny = intent === INTENT.PENNYWISE;
    let facts = null;

    if (isPenny) {
      console.time("facts_mcp");
      const [sumR, catR, budR] = await Promise.all([
        execMcp(
          "get_monthly_summary",
          { month: curMonth },
          state
        ),
        execMcp(
          "get_spending_by_category",
          { month: curMonth },
          state
        ),
        execMcp(
          "get_budget_status",
          { month: curMonth },
          state
        ),
      ]);
      facts = {
        month: curMonth,
        summary: parseMcp(sumR)?.summary || null,
        categories: parseMcp(catR)?.categories || [],
        budgets: parseMcp(budR)?.summary || [],
      };
      console.timeEnd("facts_mcp");
    }

    const tplFallback = fallbackTpl(facts, curMonth);
    const messages = [
      {
        role: "system",
        content: buildFactsPrompt(facts, curDate),
      },
      ...cleanHistory(history),
      { role: "user", content: message },
    ];

    console.time("llm_answer");
    const res = await chat({
      label: "answer",
      messages,
      timeoutMs: 8000,
    });
    console.timeEnd("llm_answer");

    if (!res?.content) {
      return {
        answer: formatAnswer(tplFallback),
        toolsUsed: state.toolsUsed,
      };
    }

    const reply = classifyReply(res);
    if (reply.type !== "NORMAL_ANSWER") {
      return {
        answer: formatAnswer(tplFallback),
        toolsUsed: state.toolsUsed,
      };
    }

    const guarded = isPenny
      ? guardNumbers(
          reply.content,
          facts,
          message,
          tplFallback
        )
      : reply.content;

    return {
      answer: formatAnswer(guarded),
      toolsUsed: state.toolsUsed,
    };
  } finally {
    console.timeEnd("agent_total");
  }
}
