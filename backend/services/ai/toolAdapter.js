function cleanSchema(schema) {
  if (!schema) {
    return { type: "object", properties: {} };
  }
  const { $schema: _drop, ...rest } = schema;
  return rest;
}

export function convertMcpToolsToOllama(mcpTools) {
  return mcpTools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description || "",
      parameters: cleanSchema(tool.inputSchema),
    },
  }));
}
