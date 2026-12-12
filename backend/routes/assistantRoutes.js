import express from "express";
import { runAgent } from "../services/ai/agent.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();
const chatHits = new Map();
const RATE_LIMIT = 6;
const RATE_WINDOW_MS = 60 * 1000;

function rateLimitChat(req, res, next) {
  const uid = String(req.user?.id || req.userId || req.ip);
  const now = Date.now();
  const prev = (chatHits.get(uid) || []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (prev.length >= RATE_LIMIT) {
    chatHits.set(uid, prev);
    return res.status(429).json({
      success: false,
      message: "Rate limit: max 6 chat requests per minute.",
    });
  }
  prev.push(now);
  chatHits.set(uid, prev);
  next();
}

router.post("/", protect, rateLimitChat, async (req, res) => {
    try {
        const {
            message,
            history = [],
            userName = "",
        } = req.body;

        if (
            !message ||
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Message is required",
            });
        }

        if (!Array.isArray(history)) {
            return res.status(400).json({
                success: false,
                message: "History must be an array",
            });
        }

        const cleanedHistory = history
            .filter(
                (item) =>
                    item &&
                    (item.role === "user" || item.role === "assistant") &&
                    typeof item.content === "string"
            )
            .slice(-20)
            .map((item) => ({
                role: item.role,
                content: item.content.trim(),
            }))
            .filter((item) => item.content);

        const cleanUserName =
            typeof userName === "string"
                ? userName.trim().slice(0, 30)
                : "";

        const result = await runAgent(message.trim(), {
            userId: req.user?.id || req.userId,
            token: req.headers.authorization,
            history: cleanedHistory,
            userName: cleanUserName,
        });

        return res.json({
            success: true,
            answer: result.answer,
            toolsUsed: result.toolsUsed,
        });
    } catch (error) {
        console.error("Assistant error:", error);

        return res.status(500).json({
            success: false,
            message: "AI assistant failed",
        });
    }
});

export default router;