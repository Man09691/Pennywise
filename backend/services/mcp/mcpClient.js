import path from "path";
import { fileURLToPath } from "url";
import {
  Client,
} from "@modelcontextprotocol/sdk/client/index.js";
import {
  StdioClientTransport,
} from "@modelcontextprotocol/sdk/client/stdio.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MCP_DIR = path.resolve(DIR, "../../../mcp-server");
const MCP_ENTRY = path.join(MCP_DIR, "src", "index.js");

let client = null;
let transport = null;
let isConnected = false;
let pending = null;

/**
 * Connect the Pennywise backend to our MCP server.
 */
export async function connectMcp() {
  if (isConnected && client) {
    return client;
  }
  if (pending) {
    return pending;
  }

  pending = (async () => {
    const port = process.env.PORT || 5000;
    transport = new StdioClientTransport({
      command: "node",
      args: [MCP_ENTRY],
      cwd: MCP_DIR,
      env: {
        ...process.env,
        PENNYWISE_API_URL: `http://127.0.0.1:${port}`,
      },
    });

    client = new Client({
      name: "pennywise-backend",
      version: "1.0.0",
    });

    await client.connect(transport);
    isConnected = true;
    console.log("MCP client connected to Pennywise MCP");
    return client;
  })();

  try {
    return await pending;
  } finally {
    pending = null;
  }
}

/**
 * Get the tools currently exposed by the MCP server.
 */
export async function listMcpTools() {
  const mcp = await connectMcp();
  const res = await mcp.listTools();
  return res.tools;
}

/**
 * Call one MCP tool.
 */
export async function callMcpTool(
  name,
  args = {},
  ctx = {}
) {
  const mcp = await connectMcp();
  return await mcp.callTool({
    name,
    arguments: args,
    _meta: {
      userId: ctx.userId,
      token: ctx.token,
    },
  });
}
