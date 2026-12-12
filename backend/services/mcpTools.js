import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import Budget from "../models/Budget.js";

const IST_MS = 330 * 60 * 1000;

function parseMonth(raw, yearArg) {
  const yn = Number(yearArg);
  const mn = Number(raw);
  if (
    Number.isInteger(yn) &&
    Number.isInteger(mn) &&
    mn >= 1 &&
    mn <= 12
  ) {
    const p = String(mn).padStart(2, "0");
    return { year: yn, month: mn, monthStr: `${yn}-${p}` };
  }
  const m = String(raw || "").trim();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) {
    const [y, num] = m.split("-").map(Number);
    return { year: y, month: num, monthStr: m };
  }
  const ist = new Date(Date.now() + IST_MS);
  const y = ist.getUTCFullYear();
  const num = ist.getUTCMonth() + 1;
  const pad = String(num).padStart(2, "0");
  return { year: y, month: num, monthStr: `${y}-${pad}` };
}

function monthRange(year, month) {
  const s = Date.UTC(year, month - 1, 1) - IST_MS;
  const e = Date.UTC(year, month, 1) - IST_MS;
  return { start: new Date(s), end: new Date(e) };
}

export function baseMatch(userId, year, month) {
  const { start, end } = monthRange(year, month);
  return {
    user: new mongoose.Types.ObjectId(userId),
    isDeleted: { $ne: true },
    date: { $gte: start, $lt: end },
  };
}

function cleanCatName(raw) {
  return String(raw || "")
    .trim()
    .replace(/^(?:the|a|an)\s+/i, "")
    .trim();
}

async function resolveCategory(raw, userId) {
  const name = cleanCatName(raw);
  if (!name) return null;
  if (mongoose.Types.ObjectId.isValid(name)) {
    return Category.findOne({
      _id: name,
      isDeleted: false,
      $or: [{ isDefault: true }, { user: userId }],
    }).lean();
  }
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Category.findOne({
    isDeleted: false,
    name: new RegExp(`^${safe}$`, "i"),
    $or: [{ isDefault: true }, { user: userId }],
  }).lean();
}

export async function get_categories(_args, userId) {
  const uid = new mongoose.Types.ObjectId(userId);
  const categories = await Category.aggregate([
    {
      $match: {
        isDeleted: false,
        $or: [{ isDefault: true }, { user: uid }],
      },
    },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: {
          name: { $toLower: "$name" },
          type: "$type",
          isDefault: "$isDefault",
        },
        doc: { $first: "$$ROOT" },
      },
    },
    { $replaceRoot: { newRoot: "$doc" } },
    { $sort: { name: 1 } },
  ]);
  return {
    found: categories.length > 0,
    categories,
  };
}

export async function get_transactions(args = {}, userId) {
  const { from, to, category, type, limit, skip, page } =
    args;
  const query = args?.month
    ? baseMatch(
        userId,
        parseMonth(args.month, args.year).year,
        parseMonth(args.month, args.year).month
      )
    : {
        user: new mongoose.Types.ObjectId(userId),
        isDeleted: { $ne: true },
      };

  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) query.date.$lte = new Date(to);
  }
  if (type && ["income", "expense"].includes(type)) {
    query.type = type;
  }
  if (category) {
    const cat = await resolveCategory(category, userId);
    if (!cat) {
      return {
        found: false,
        transactions: [],
        total: 0,
        message: "No matching category found.",
      };
    }
    query.category = cat._id;
  }

  const rawLim = parseInt(limit, 10);
  const lim = Number.isFinite(rawLim) && rawLim > 0
    ? Math.min(50, rawLim)
    : 10;
  const rawPg = parseInt(page, 10);
  const rawSk = parseInt(skip, 10);
  const sk = Number.isFinite(rawSk) && rawSk >= 0
    ? rawSk
    : Number.isFinite(rawPg) && rawPg > 0
      ? (rawPg - 1) * lim
      : 0;

  const [transactions, total] = await Promise.all([
    Transaction.find(query)
      .populate("category", "name type")
      .sort({ date: -1, createdAt: -1 })
      .skip(sk)
      .limit(lim)
      .lean(),
    Transaction.countDocuments(query),
  ]);

  if (!transactions.length) {
    return {
      found: false,
      transactions: [],
      total,
      message: "No transactions found.",
    };
  }
  return { found: true, transactions, total };
}

export async function get_monthly_summary(args, userId) {
  const { year, month, monthStr } = parseMonth(
    args?.month,
    args?.year
  );
  const match = baseMatch(userId, year, month);
  const agg = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$type",
        total: { $sum: "$amount" },
        count: { $sum: 1 },
      },
    },
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  let count = 0;
  for (const g of agg) {
    count += g.count || 0;
    if (g._id === "income") totalIncome = g.total || 0;
    if (g._id === "expense") totalExpense = g.total || 0;
  }
  return {
    found: count > 0,
    month: monthStr,
    count,
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      count,
    },
  };
}

export async function get_spending_by_category(
  args = {},
  userId
) {
  const { year, month, monthStr } = parseMonth(
    args?.month,
    args?.year
  );
  const txType =
    args?.type === "income" ? "income" : "expense";
  const match = {
    ...baseMatch(userId, year, month),
    type: txType,
  };
  const rows = await Transaction.find(match)
    .populate("category", "name")
    .lean();

  const totals = {};
  for (const tx of rows) {
    const name = tx.category?.name || "Other";
    totals[name] = (totals[name] || 0) + tx.amount;
  }
  const categories = Object.entries(totals)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
  return {
    found: categories.length > 0,
    month: monthStr,
    type: txType,
    categories,
  };
}

async function calcSpent(uid, catId, year, month) {
  const match = {
    ...baseMatch(uid, year, month),
    category: catId,
    type: "expense",
  };
  const agg = await Transaction.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return agg[0]?.total || 0;
}

export async function getBudgetStatus(args = {}, userId) {
  const uid = new mongoose.Types.ObjectId(userId);
  const parsed = parseMonth(args?.month, args?.year);
  const { year, month } = parsed;
  const match = {
    ...baseMatch(uid, year, month),
    type: "expense",
  };

  let catDoc = null;
  if (args?.category) {
    catDoc = await resolveCategory(args.category, uid);
    if (!catDoc) return { year, month, rows: [] };
    match.category = catDoc._id;
  }

  const spentAgg = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$category",
        spent: { $sum: "$amount" },
      },
    },
  ]);
  const spentMap = new Map(
    spentAgg.map((r) => [String(r._id), r.spent || 0])
  );

  const bQuery = {
    user: uid,
    month,
    year,
    isDeleted: { $ne: true },
  };
  if (catDoc) bQuery.category = catDoc._id;
  const budgets = await Budget.find(bQuery)
    .populate("category", "name")
    .lean();

  const rows = budgets.map((b) => {
    const cid = String(b.category?._id || b.category);
    const name = b.category?.name || "Other";
    const limit = Number(b.amount) || 0;
    const spent = spentMap.get(cid) || 0;
    return {
      category: name,
      limit,
      spent,
      over: spent > limit,
    };
  });
  return { year, month, rows };
}

export async function get_budget_status(args = {}, userId) {
  const { year, month, monthStr } = parseMonth(
    args?.month,
    args?.year
  );

  if (args?.category) {
    const cat = await resolveCategory(
      args.category,
      userId
    );
    const label = cleanCatName(args.category);
    if (!cat) {
      return {
        found: false,
        category: label,
        month: monthStr,
        message: `There is no budget set for ${label}.`,
      };
    }
    const b = await Budget.findOne({
      user: userId,
      category: cat._id,
      month,
      year,
      isDeleted: { $ne: true },
    }).lean();
    if (!b) {
      return {
        found: false,
        category: cat.name,
        month: monthStr,
        message: `There is no budget set for ${cat.name}.`,
      };
    }
    const spent = await calcSpent(
      userId,
      cat._id,
      year,
      month
    );
    return {
      found: true,
      category: cat.name,
      budget: b.amount,
      spent,
      remaining: b.amount - spent,
      month: monthStr,
    };
  }

  const budgets = await Budget.find({
    user: userId,
    month,
    year,
    isDeleted: { $ne: true },
  })
    .populate("category", "name type")
    .lean();

  const summary = [];
  for (const b of budgets) {
    const spent = await calcSpent(
      userId,
      b.category._id,
      year,
      month
    );
    const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
    summary.push({
      budgetId: b._id,
      category: b.category,
      budgetAmount: b.amount,
      spent,
      remaining: b.amount - spent,
      percentage: Number(pct.toFixed(2)),
      exceeded: spent > b.amount,
    });
  }
  return {
    found: summary.length > 0,
    month: monthStr,
    summary,
  };
}

export const get_category_budget = get_budget_status;
export const get_balance = get_monthly_summary;

export const TOOL_SCHEMAS = [
  {
    name: "get_transactions",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string" },
        to: { type: "string" },
        category: { type: "string" },
        type: {
          type: "string",
          enum: ["income", "expense"],
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
        },
        skip: { type: "integer", minimum: 0 },
        page: { type: "integer", minimum: 1 },
      },
    },
  },
  {
    name: "get_monthly_summary",
    inputSchema: {
      type: "object",
      properties: { month: { type: "string" } },
      required: ["month"],
    },
  },
  {
    name: "get_spending_by_category",
    inputSchema: {
      type: "object",
      properties: {
        month: { type: "string" },
        type: {
          type: "string",
          enum: ["income", "expense"],
        },
      },
      required: ["month"],
    },
  },
  {
    name: "get_categories",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "getBudgetStatus",
    inputSchema: {
      type: "object",
      properties: {
        year: { type: "integer" },
        month: { type: "integer", minimum: 1, maximum: 12 },
        category: { type: "string" },
      },
    },
  },
  {
    name: "get_budget_status",
    inputSchema: {
      type: "object",
      properties: {
        month: { type: "string" },
        category: { type: "string" },
      },
      required: ["month"],
    },
  },
  {
    name: "get_category_budget",
    inputSchema: {
      type: "object",
      properties: {
        month: { type: "string" },
        category: { type: "string" },
      },
      required: ["month"],
    },
  },
  {
    name: "get_balance",
    inputSchema: {
      type: "object",
      properties: { month: { type: "string" } },
      required: ["month"],
    },
  },
];

const FNS = {
  get_transactions,
  get_monthly_summary,
  get_spending_by_category,
  get_categories,
  getBudgetStatus,
  get_budget_status,
  get_category_budget,
  get_balance,
};

export async function callDirectTool(name, args, userId) {
  const fn = FNS[name];
  if (!fn) {
    return {
      isError: true,
      error: `Unknown tool: ${name}`,
    };
  }
  return await fn(args, userId);
}
