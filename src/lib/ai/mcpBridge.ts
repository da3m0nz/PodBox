/**
 * Renderer half of the MCP bridge. Rust serves localhost requests and forwards
 * them through the same tool catalogue as the assistant.
 */
import { mcp } from '@/lib/native';
import { AI_TOOLS, runTool } from './tools';

export function startMcpBridge(): () => void {
  if (!mcp) return () => {};

  mcp.setTools(
    AI_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    })),
  );

  return mcp.onToolCall(async ({ id, name, args }) => {
    const outcome = await runTool(name, args);
    mcp?.result(id, outcome);
  });
}
