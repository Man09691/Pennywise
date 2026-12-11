import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";

dotenv.config();

const CAT_DEFS = [
  { name: "Food", type: "expense" },
  { name: "Transport", type: "expense" },
  { name: "Bills", type: "expense" },
  { name: "Shopping", type: "expense" },
  { name: "Salary", type: "income" },
  { name: "Freelance", type: "income" },
];

const ITEMS = [
  ["Monthly Salary", 65000, "Salary", "Bank Transfer", 5],
  ["UI Consulting", 15000, "Freelance", "Bank Transfer",
   12],
  ["Grocery Store", 2400, "Food", "UPI", 14],
  ["Metro Card Topup", 600, "Transport", "UPI", 16],
  ["Electricity Bill", 1850, "Bills", "UPI", 18],
  ["Running Shoes", 3200, "Shopping", "Debit Card", 20],
  ["Cafe Lunch", 480, "Food", "UPI", 22],
  ["Cab to Airport", 950, "Transport", "UPI", 25],
  ["Monthly Salary", 65000, "Salary", "Bank Transfer", 35],
  ["Web Audit", 12000, "Freelance", "Bank Transfer", 38],
  ["Internet Fiber", 999, "Bills", "UPI", 40],
  ["Weekly Groceries", 2150, "Food", "UPI", 42],
  ["Fuel Refill", 1600, "Transport", "Credit Card", 45],
  ["Office Shirt", 1800, "Shopping", "Debit Card", 48],
  ["Dinner Out", 1100, "Food", "Credit Card", 51],
  ["Mobile Recharge", 599, "Bills", "UPI", 54],
  ["Train Ticket", 740, "Transport", "UPI", 58],
  ["Monthly Salary", 65000, "Salary", "Bank Transfer", 65],
  ["API Work", 10500, "Freelance", "Bank Transfer", 68],
  ["Water Bill", 450, "Bills", "UPI", 70],
  ["Organic Market", 1950, "Food", "Cash", 73],
  ["Headphones", 2999, "Shopping", "Credit Card", 76],
  ["Bus Pass", 400, "Transport", "Cash", 79],
  ["Gas Cylinder", 920, "Bills", "UPI", 82],
  ["Coffee & Snacks", 320, "Food", "UPI", 85],
];

function daysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

async function ensureCat(userId, name, type) {
  const re = new RegExp(`^${name}$`, "i");
  let cat = await Category.findOne({
    isDeleted: false,
    name: re,
    type,
    $or: [{ isDefault: true }, { user: userId }],
  });
  if (!cat) {
    cat = await Category.create({
      user: userId,
      name,
      type,
      isDefault: false,
    });
  }
  return cat;
}

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI missing in .env");

  await mongoose.connect(uri, {
    tls: true,
    tlsAllowInvalidCertificates: true,
    family: 4,
  });

  const email = "demo@pennywise.com";
  let user = await User.findOne({ email });
  if (!user) {
    const passwordHash = await bcrypt.hash("Demo@123", 10);
    user = await User.create({
      name: "Demo User",
      email,
      passwordHash,
    });
  }

  const catMap = new Map();
  for (const c of CAT_DEFS) {
    const doc = await ensureCat(user._id, c.name, c.type);
    catMap.set(c.name, doc);
  }

  await Transaction.deleteMany({ user: user._id });

  const docs = ITEMS.map(([title, amt, catN, pay, ago]) => {
    const cat = catMap.get(catN);
    return {
      user: user._id,
      title,
      amount: amt,
      type: cat.type,
      category: cat._id,
      paymentMethod: pay,
      date: daysAgo(ago),
      note: `${catN} transaction`,
      isDeleted: false,
      deletedAt: null,
    };
  });

  await Transaction.insertMany(docs);
  const totalUsers = await User.countDocuments();
  console.log("Seeded demo transactions:", docs.length);
  console.log("Total users preserved:", totalUsers);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Seed error:", err.message);
  process.exit(1);
});
