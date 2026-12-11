import {
    askOllama,
    askOllamaForJSON,
} from "../llm/ollamaClient.js";
import {
    connectMcp,
    listMcpTools,
} from "../mcp/mcpClient.js";

function buildToolDescription(tools) {
    return tools
        .map((tool) => {
            return `
Tool name: ${tool.name}
Description: ${tool.description || "No description provided"}
Input schema: ${JSON.stringify(tool.inputSchema || {})}
`;
        })
        .join("\n");
}

export async function initializeAI() {
    console.log("Initializing Pennywise AI...");

    await connectMcp();

    const tools = await listMcpTools();

    console.log("MCP tools available to AI:");

    for (const tool of tools) {
        console.log("-", tool.name);
    }

    console.log("Pennywise AI initialized successfully.");

    return tools;
}

export async function decideTool(userMessage) {
    const tools = await initializeAI();

    const toolDescription = buildToolDescription(tools);

    const currentMonth = new Date().toISOString().slice(0, 7);

    const prompt = `
You are the tool-selection system for Pennywise.

Pennywise is a personal expense tracker.

The user can ask you ANY normal question.
They can ask general questions such as:
- What is Newton's first law?
- Explain machine learning.
- Write a Python program.

These questions do NOT require Pennywise tools.

However, if the user asks about THEIR Pennywise financial data,
you must choose the appropriate Pennywise MCP tool.

Available tools:

${toolDescription}

Current month:
${currentMonth}

User question:
"${userMessage}"

Decide whether a Pennywise MCP tool is required.

If the question requires Pennywise user data,
choose the most appropriate tool.

If the question is a normal/general question,
do not choose a tool.

Return ONLY JSON using this structure:

{
    "useTool": true,
    "toolName": "exact_tool_name",
    "arguments": {},
    "reason": "short explanation"
}

OR:

{
    "useTool": false,
    "toolName": null,
    "arguments": {},
    "reason": "short explanation"
}

Rules:

1. Never invent a tool name.
2. toolName must exactly match one of the available tools.
3. Do not answer the user's question.
4. Only decide whether a tool is needed.
5. If the user asks about their own financial data, use a Pennywise tool.
6. If the user asks a general knowledge question, do not use a Pennywise tool.
`;

    return await askOllamaForJSON(prompt);
}