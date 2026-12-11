import dotenv from "dotenv";
import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import Budget from "../models/Budget.js";

dotenv.config();

async function main() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI missing in .env");
  }

  await mongoose.connect(uri, {
    tls: true,
    tlsAllowInvalidCertificates: true,
    family: 4,
  });

  await Transaction.createIndexes();
  await Budget.createIndexes();
  await Category.collection.createIndex(
    { user: 1, name: 1 },
    {
      unique: true,
      partialFilterExpression: {
        isDefault: false,
        isDeleted: false,
        user: { $type: "objectId" },
      },
    }
  );

  const txIdx = await Transaction.collection.indexes();
  const catIdx = await Category.collection.indexes();
  const budIdx = await Budget.collection.indexes();

  console.log("Transaction indexes:", txIdx.length);
  console.log("Category indexes:", catIdx.length);
  console.log("Budget indexes:", budIdx.length);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Index error:", err.message);
  process.exit(1);
});
