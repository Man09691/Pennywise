import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js"; // import the function we just wrote
import authRoutes from "./routes/authRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import transactionRoutes from "./routes/transactionRoutes.js";
import budgetRoutes from "./routes/budgetRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import assistantRoutes from "./routes/assistantRoutes.js";


dotenv.config();

// Call it here — this actually attempts the database connection when the server starts
connectDB();

const app = express();
app.set("trust proxy", 1);

const front = (
  process.env.FRONTEND_URL ||
  process.env.CORS_ORIGIN ||
  ""
).replace(/\/+$/, "");
const allowed = new Set(
  [front, "http://localhost:5173"].filter(Boolean)
);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowed.has(origin)) {
        return cb(null, true);
      }
      return cb(null, false);
    },
  })
);
app.use(express.json());

app.get(["/health", "/api/health"], (req, res) => {
  const up = mongoose.connection.readyState === 1;
  if (!up) {
    return res.status(503).json({ status: "error" });
  }
  return res.status(200).json({
    status: "ok",
    db: "connected",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use("/api/assistant", assistantRoutes);
app.use("/api/chat", assistantRoutes);

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (process.env.USE_LOCAL_MCP === "true") {
    import("./services/mcp/mcpClient.js")
      .then((m) => m.connectMcp())
      .catch((e) => {
        console.error("MCP prewarm fail:", e.message);
      });
  }
});