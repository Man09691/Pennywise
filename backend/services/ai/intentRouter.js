import { chat } from "../llm/index.js";

export const INTENT = Object.freeze({
  GENERAL: "GENERAL",
  PENNYWISE: "PENNYWISE",
});

const SYS = [
  "Sort chat messages for Pennywise expense app.",
  "Answer PENNYWISE if asking about user's own",
  "spending, income, balance, transactions, or budget.",
  "Answer GENERAL for everything else.",
  'Return JSON {"intent":"GENERAL"} or',
  '{"intent":"PENNYWISE"}.',
].join(" ");

const INTENT_SCHEMA = {
  type: "object",
  properties: {
    intent: {
      type: "string",
      enum: [INTENT.GENERAL, INTENT.PENNYWISE],
    },
  },
  required: ["intent"],
};

export async function decideIntent(
  message,
  { timeoutMs = 15000 } = {}
) {
  const msg = await chat({
    label: "intent",
    timeoutMs,
    format: INTENT_SCHEMA,
    messages: [
      { role: "system", content: SYS },
      {
        role: "user",
        content: `Classify: ${JSON.stringify(message)}`,
      },
    ],
  });

  if (!msg?.content) {
    return { intent: INTENT.PENNYWISE, fallback: true };
  }

  try {
    const parsed = JSON.parse(msg.content);
    if (
      parsed.intent === INTENT.GENERAL ||
      parsed.intent === INTENT.PENNYWISE
    ) {
      return { intent: parsed.intent, fallback: false };
    }
  } catch {
    // Fallback below
  }

  return { intent: INTENT.PENNYWISE, fallback: true };
}
