export function detectPennywiseTool(message) {
    const text = message.toLowerCase();

    // Monthly income / expense / balance
    if (
        text.includes("how much did i spend") ||
        text.includes("how much have i spent") ||
        text.includes("my spending this month") ||
        text.includes("my expenses this month") ||
        text.includes("my income this month") ||
        text.includes("my balance") ||
        text.includes("my financial summary")
    ) {
        return {
            useTool: true,
            toolName: "get_monthly_summary",
        };
    }

    // Spending by category
    if (
        text.includes("where did i spend") ||
        text.includes("spending by category") ||
        text.includes("expenses by category") ||
        text.includes("which category") ||
        text.includes("where am i spending")
    ) {
        return {
            useTool: true,
            toolName: "get_spending_by_category",
        };
    }

    // Transactions
    if (
        text.includes("show my transactions") ||
        text.includes("my transactions") ||
        text.includes("show my expenses") ||
        text.includes("my expenses") ||
        text.includes("transaction history")
    ) {
        return {
            useTool: true,
            toolName: "get_transactions",
        };
    }

    // Categories
    if (
        text.includes("my categories") ||
        text.includes("available categories") ||
        text.includes("what categories do i have")
    ) {
        return {
            useTool: true,
            toolName: "get_categories",
        };
    }

    // Budget
    if (
        text.includes("my budget") ||
        text.includes("budget status") ||
        text.includes("am i over budget") ||
        text.includes("budget this month")
    ) {
        return {
            useTool: true,
            toolName: "get_budget_status",
        };
    }

    // No Pennywise data required
    return {
        useTool: false,
        toolName: null,
    };
}