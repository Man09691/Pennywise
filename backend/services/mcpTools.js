import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import Budget from "../models/Budget.js";

function parseMonth(month) {
  const m = String(month || "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) {
    const now = new Date();
    return {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
    };
  }
  const [y, num] = m.split("-").map(Number);
  return { year: y, month: num };
}

function monthRange(year, month) {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { start, end };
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
  return { success: true, categories };
}

export async function get_transactions(args = {}, userId) {
  const { from, to, category, type, limit } = args;
  const query = { user: userId, isDeleted: false };

  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) query.date.$lte = new Date(to);
  }
  if (type && ["income", "expense"].includes(type)) {
    query.type = type;
  }
  if (category) {
    if (mongoose.Types.ObjectId.isValid(category)) {
      query.category = category;
    } else {
      const safe = String(category)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const cat = await Category.findOne({
        isDeleted: false,
        name: new RegExp(`^${safe}$`, "i"),
        $or: [{ isDefault: true }, { user: userId }],
      }).lean();
      if (!cat) {
        return {
          success: true,
          transactions: [],
          total: 0,
        };
      }
      query.category = cat._id;
    }
  }

  const raw = parseInt(limit, 10);
  const lim = Number.isFinite(raw) && raw > 0
    ? Math.min(100, raw)
    : 100;

  const [transactions, total] = await Promise.all([
    Transaction.find(query)
      .populate("category", "name type")
      .sort({ date: -1, createdAt: -1 })
      .limit(lim)
      .lean(),
    Transaction.countDocuments(query),
  ]);
  return { success: true, transactions, total };
}

export async function get_monthly_summary(args, userId) {
  const { year, month } = parseMonth(args?.month);
  const { start, end } = monthRange(year, month);
  const rows = await Transaction.find({
    user: userId,
    isDeleted: false,
    date: { $gte: start, $lt: end },
  }).lean();

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of rows) {
    if (tx.type === "income") totalIncome += tx.amount;
    if (tx.type === "expense") totalExpense += tx.amount;
  }
  return {
    success: true,
    month,
    year,
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    },
  };
}

export async function get_spending_by_category(
  args,
  userId
) {
  const { year, month } = parseMonth(args?.month);
  const { start, end } = monthRange(year, month);
  const rows = await Transaction.find({
    user: userId,
    type: "expense",
    isDeleted: false,
    date: { $gte: start, $lt: end },
  })
    .populate("category", "name")
    .lean();

  const totals = {};
  for (const tx of rows) {
    const name = tx.category?.name || "Other";
    totals[name] = (totals[name] || 0) + tx.amount;
  }
  const categories = Object.entries(totals).map(
    ([category, amount]) => ({ category, amount })
  );
  return { success: true, month, year, categories };
}

export async function get_budget_status(args, userId) {
  const { year, month } = parseMonth(args?.month);
  const { start, end } = monthRange(year, month);
  const budgets = await Budget.find({
    user: userId,
    month,
    year,
    isDeleted: false,
  })
    .populate("category", "name type")
    .lean();

  const summary = [];
  for (const b of budgets) {
    const agg = await Transaction.aggregate([
      {
        $match: {
          user: b.user,
          category: b.category._id,
          type: "expense",
          isDeleted: false,
          date: { $gte: start, $lt: end },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const spent = agg[0]?.total || 0;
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
  return { success: true, month, year, summary };
}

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
          maximum: 100,
        },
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
      properties: { month: { type: "string" } },
      required: ["month"],
    },
  },
  {
    name: "get_categories",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_budget_status",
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
  get_budget_status,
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
