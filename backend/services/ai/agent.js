import { chat } from "../llm/index.js";
import {
  callDirectTool,
  TOOL_SCHEMAS,
} from "../mcpTools.js";
import { classifyReply } from "./replyClassifier.js";
import { validateToolCall } from "./validator.js";
import { fastRules } from "./fastRules.js";
import { shrinkResult } from "./summarizer.js";
import { formatAnswer } from "./formatAnswer.js";
import { getDataVersion } from "./dataVersion.js";
import {
  greetTpl,
  topCategoriesTpl,
  transactionsTpl,
  monthlyTpl,
  spendThisMonthTpl,
  summaryTpl,
  categoryTotalTpl,
  budgetCategoryTpl,
  budgetStatusTpl,
  compareMonthsTpl,
  definitionTpl,
  fallbackTpl,
} from "./templates.js";

const CACHE_TTL = 5 * 60 * 1000;
export const aiCache = new Map();

const OOS_MSG =
  "I can help with budget, transactions, categories, " +
  "balance and compare last two months. " +
  "Please ask one of these.";

const RE_OOS_BLOCK = new RegExp(
  "\\b(?:delete|remove|erase|drop|edit|update|modify|" +
    "add|create|insert|predict|forecast|future|" +
    "next\\s+month|next\\s+year|credit\\s*card|" +
    "debit\\s*card|upi|bank\\s*transfer|" +
    "payment\\s*method|weather|movie|recipe|" +
    "export|csv|pdf|email|translate)\\b",
  "i"
);

const RE_IN_SCOPE = new RegExp(
  "\\b(?:top\\s+categories|categor(?:y|ies)|" +
    "last\\s+transaction|transactions?|" +
    "total\\s+(?:spent|spend|expense|spending|income|" +
    "earned|earnings)|monthly\\s+(?:summary|expense|" +
    "income|spending)|how\\s+much\\s+(?:did\\s+i\\s+)?" +
    "(?:spend|spent|earn|earned)|balance|budget|" +
    "define|explain|meaning|kya\\s+hai|" +
    "kya\\s+hota\\s+hai|" +
    "compar(?:e|ison)|last\\s+(?:two|2)\\s+months|" +
    "joke|main\\s+role|your\\s+role|who\\s+are\\s+you|" +
    "who\\s+am\\s+i|my\\s+name|mera\\s+naam|" +
    "what\\s+(?:can|do)\\s+you\\s+do)\\b|" +
    "^what(?:'s|\\s+is)\\b",
  "i"
);

function isInScope(msg, rule) {
  const txt = String(msg || "").trim();
  if (!txt || RE_OOS_BLOCK.test(txt)) return false;
  if (rule) return true;
  return RE_IN_SCOPE.test(txt);
}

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

function prevMonthStr(ym) {
  const [y, m] = String(ym).split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return `${py}-${String(pm).padStart(2, "0")}`;
}

function cacheKey(name, args, userId) {
  const uid = String(userId || "anon");
  const ver = getDataVersion(uid);
  const mo = args?.month
    ? args?.year
      ? `${args.year}-` +
        `${String(args.month).padStart(2, "0")}`
      : String(args.month)
    : "";
  const tp = args?.type || "";
  const cat = args?.category
    ? String(args.category).toLowerCase()
    : "";
  const ext =
    args?.limit || args?.skip || args?.page || "";
  const parts = [uid, name, mo, tp, cat, ext].filter(
    (x) => x !== ""
  );
  return `${parts.join(":")}:v${ver}`;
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
    const safeTag = cKey.slice(cKey.indexOf(":") + 1);
    console.log("Cache hit:", safeTag);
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

function sortTop3Cats(catData) {
  const list = catData?.categories || [];
  return list
    .map((c) => ({
      name: c.category || "Other",
      total: Number(c.amount) || 0,
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 3);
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
      const top3 = sortTop3Cats(parseMcp(res));
      return topCategoriesTpl(top3, m, t);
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
    if (plan.plan === "getSpendThisMonth") {
      const m = plan.month || curMonth;
      const res = await execMcp(
        "get_monthly_summary",
        { month: m },
        state
      );
      const data = parseMcp(res);
      return spendThisMonthTpl(data?.summary);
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
    if (plan.plan === "getBudgetStatus") {
      const args = {
        year: plan.year,
        month: plan.month,
      };
      if (plan.category) args.category = plan.category;
      const res = await execMcp(
        "getBudgetStatus",
        args,
        state
      );
      return budgetStatusTpl(parseMcp(res));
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
    if (plan.plan === "compareMonths") {
      const prev = prevMonthStr(curMonth);
      const [pRes, cRes] = await Promise.all([
        execMcp(
          "get_monthly_summary",
          { month: prev },
          state
        ),
        execMcp(
          "get_monthly_summary",
          { month: curMonth },
          state
        ),
      ]);
      const pData = parseMcp(pRes);
      const cData = parseMcp(cRes);
      return compareMonthsTpl(pData, cData);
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

const CHAT_ALLOW = new Set(["joke", "definition", "other"]);
const CLS_SYS = [
  "Reply with ONE lowercase word only:",
  "joke, definition, or other.",
  "joke = user wants a joke.",
  "definition = asking what a term means,",
  "who user is, or your role.",
  "other = everything else.",
].join(" ");

async function classifyChatOnly(message) {
  try {
    const res = await chat({
      label: "chat_classify",
      order: "groq,gemini",
      temperature: 0,
      maxTokens: 10,
      timeoutMs: 5000,
      messages: [
        { role: "system", content: CLS_SYS },
        { role: "user", content: String(message || "") },
      ],
    });
    const word = String(res?.content || "")
      .trim()
      .toLowerCase()
      .split(/[^a-z]+/)[0];
    return CHAT_ALLOW.has(word) ? word : "other";
  } catch {
    return "other";
  }
}

function buildChatPrompt(curDate, userName) {
  const cleanName = String(userName || "")
    .trim()
    .slice(0, 30);
  const lines = [
    "You are Pennywise AI personal finance assistant.",
    `Today is ${curDate}. Answer in English concisely.`,
  ];
  if (cleanName) {
    lines.push(
      `User name is ${cleanName}. Use it naturally in`,
      "Hinglish or English when user asks who am I,",
      "or budget, or summary. Do not force name in",
      "every reply."
    );
  } else {
    lines.push("Do not invent user's name if unknown.");
  }
  lines.push(
    "Never invent user account numbers. No tools.",
    "Do NOT use **, *, #, __, markdown. Use plain",
    "text only. Use - for bullets and 1. for numbers."
  );
  return lines.join("\n");
}

export async function runAgent(
  message,
  { userId, token, history = [], userName = "" } = {}
) {
  console.time("agent_total");
  try {
    console.log("\nInitializing Pennywise AI agent...");
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    const curDate = ist.toISOString().slice(0, 10);
    const curMonth = curDate.slice(0, 7);
    const state = {
      userId,
      token,
      mcpTools: [],
      reqCache: new Map(),
      toolsUsed: [],
    };

    console.time("intent");
    if (RE_OOS_BLOCK.test(String(message || ""))) {
      console.timeEnd("intent");
      console.log("OutOfScope: blocked");
      return { answer: OOS_MSG, toolsUsed: [] };
    }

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

    if (!isInScope(message, null)) {
      console.timeEnd("intent");
      console.log("OutOfScope: unmatched");
      return { answer: OOS_MSG, toolsUsed: [] };
    }

    const chatKind = await classifyChatOnly(message);
    console.timeEnd("intent");
    console.log("ChatClass:", chatKind);

    if (chatKind === "other") {
      return { answer: OOS_MSG, toolsUsed: [] };
    }

    const tplFallback = fallbackTpl(null, curMonth);
    const messages = [
      {
        role: "system",
        content: buildChatPrompt(curDate, userName),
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
        toolsUsed: [],
      };
    }

    const reply = classifyReply(res);
    if (reply.type !== "NORMAL_ANSWER") {
      return {
        answer: formatAnswer(tplFallback),
        toolsUsed: [],
      };
    }

    return {
      answer: formatAnswer(reply.content),
      toolsUsed: [],
    };
  } finally {
    console.timeEnd("agent_total");
  }
}
