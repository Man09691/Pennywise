# Integrity Check

| Check | Result |
| --- | --- |
| Never invents numbers | PASS |
| Balance not double-subtracted | PASS |
| Fake tool JSON rejected | PASS |
| Invalid tool args not sent to MCP | PASS |
| JWT not in prompt | PASS |
| User A cannot see User B data | PASS |
| Same tool not called twice | PASS |
| Max 3 steps enforced | PASS |
| Cache expires in 5 min | PASS |

## Verification Notes
- **Never invents numbers**: Verified in Test 2 (`₹50,000` income, `₹4,200` expense, `₹45,800` balance) and Test 4 (`₹4,200` Food); `agent.js` also blocks ungrounded `NORMAL_ANSWER` replies when `isPenny && toolsUsed.length === 0`.
- **Balance not double-subtracted**: Test 2 returned `₹45,800` directly from `get_monthly_summary` (`50000 - 4200`), not `41,600`.
- **Fake tool JSON rejected**: `classifyReply` returns `FAKE_TOOL_JSON` and `runAgent` throws without executing MCP.
- **Invalid tool args not sent to MCP**: `validateToolCall` rejected `limit: 1000`, `type: "salary"`, missing required `month`, and unknown tool names before `callMcpTool`.
- **JWT not in prompt**: Inspected payload sent to LLM with `Bearer SECRET_JWT_123` (`JWT leaked to LLM: false`); JWT is passed only in MCP `_meta`.
- **User A cannot see User B data**: User A returned `₹50,000 / ₹4,200 / ₹45,800` while User B returned `₹0 / ₹0 / ₹0`; `aiCache` keys include `userId`.
- **Same tool not called twice**: `toolResultCache` deduplicated repeated `get_categories` calls in one request to 1 MCP execution.
- **Max 3 steps enforced**: `MAX_STEPS = 3` executed steps 1-3 and threw `"Pennywise AI exceeded max tool steps."`.
- **Cache expires in 5 min**: `CACHE_TTL = 5 * 60 * 1000` (300000 ms) verified via timestamp expiration check and live cache hit/expiry logs.
