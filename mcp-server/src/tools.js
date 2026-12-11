import * as z from "zod/v4";
import {
    getTransactions,
    getMonthlySummary,
    getSpendingByCategory,
    getCategories,
    getBudgetStatus,
} from "./pennywiseApi.js";

function result(data) {
    return {
        content: [
            {
                type: "text",
                text: JSON.stringify(data, null, 2),
            },
        ],
    };
}

function errorResult(error) {
    return {
        isError: true,
        content: [
            {
                type: "text",
                text: JSON.stringify({
                    success: false,
                    error: error instanceof Error ? error.message : String(error),
                }, null, 2),
            },
        ],
    };
}

export function registerTools(server) {
    server.registerTool(
        "get_transactions",
        {
            description:
                "List user transactions. " +
                "Omit unused optional filters.",
            inputSchema: z.object({
                from: z.string().optional().describe("Start date, YYYY-MM-DD"),
                to: z.string().optional().describe("End date, YYYY-MM-DD"),
                category: z.string().optional().describe("Category ID or category name"),
                type: z.enum(["income", "expense"]).optional(),
                limit: z.number().int().min(1).max(100).optional(),
            }),
        },
        async (args, ctx) => {
            try {
                return result(
                    await getTransactions(
                        args,
                        ctx.mcpReq._meta?.token
                    )
                );
            } catch (error) {
                return errorResult(error);
            }
        }
    );

    server.registerTool(
        "get_monthly_summary",
        {
            description:
                "Get monthly total income, expense, " +
                "and balance for YYYY-MM. " +
                "Use for total kharcha or summary.",
            inputSchema: z.object({
                month: z.string().describe("Month in YYYY-MM format, for example 2026-09"),
            }),
        },
        async ({ month }, ctx) => {
            try {
                return result(await getMonthlySummary(month, ctx.mcpReq._meta?.token));
            } catch (error) {
                return errorResult(error);
            }
        }
    );

    server.registerTool(
        "get_spending_by_category",
        {
            description:
                "Get monthly expense breakdown by " +
                "category for YYYY-MM. " +
                "Use for category or food spending.",
            inputSchema: z.object({
                month: z.string().describe("Month in YYYY-MM format, for example 2026-09"),
            }),
        },
        async ({ month }, ctx) => {
            try {
                return result(await getSpendingByCategory(month, ctx.mcpReq._meta?.token));
            } catch (error) {
                return errorResult(error);
            }
        }
    );

    server.registerTool(
        "get_categories",
        {
            description: "Get user categories.",
            inputSchema: z.object({}),
        },
        async (_args, ctx) => {
            try {
                return result(await getCategories(ctx.mcpReq._meta?.token));
            } catch (error) {
                return errorResult(error);
            }
        }
    );

    server.registerTool(
        "get_budget_status",
        {
            description:
                "Get monthly budget status for YYYY-MM.",
            inputSchema: z.object({
                month: z.string().describe("Month in YYYY-MM format, for example 2026-09"),
            }),
        },
        async ({ month }, ctx) => {
            try {
                return result(await getBudgetStatus(month, ctx.mcpReq._meta?.token));
            } catch (error) {
                return errorResult(error);
            }
        }
    );
}
