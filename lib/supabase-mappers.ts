import type {
  ChatSession,
  McpHttpServer,
  McpServerConfig,
  McpStdioServer,
  Message,
  ToolCallInfo,
} from "@/lib/types";

/** DB row shape for `chat_sessions` */
export interface ChatSessionRow {
  id: string;
  title: string;
  created_at: number | string;
  updated_at: number | string;
}

/** DB row shape for `messages` */
export interface MessageRow {
  id: string;
  session_id: string;
  role: string;
  content: string;
  tool_calls: unknown[] | ToolCallInfo[] | null;
  created_at: number | string;
}

/** DB row shape for `mcp_servers` */
export interface McpServerRow {
  id: string;
  name: string;
  enabled: boolean;
  transport: string;
  url: string | null;
  headers: Record<string, unknown> | null;
  command: string | null;
  args: unknown;
  env: Record<string, unknown> | null;
  created_at: number | string;
}

function num(v: number | string): number {
  return typeof v === "number" ? v : Number(v);
}

export function chatSessionRowToDomain(row: ChatSessionRow): ChatSession {
  return {
    id: row.id,
    title: row.title,
    createdAt: num(row.created_at),
    updatedAt: num(row.updated_at),
  };
}

export function messageRowToDomain(row: MessageRow): Message {
  const toolCalls = row.tool_calls;
  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    createdAt: num(row.created_at),
    toolCalls: Array.isArray(toolCalls)
      ? (toolCalls as ToolCallInfo[])
      : undefined,
  };
}

export function mcpServerRowToDomain(row: McpServerRow): McpServerConfig {
  const base = {
    id: row.id,
    name: row.name,
    enabled: row.enabled,
    createdAt: num(row.created_at),
  };
  if (row.transport === "streamable-http") {
    const s: McpHttpServer = {
      ...base,
      transport: "streamable-http",
      url: row.url ?? "",
      headers: (row.headers as Record<string, string>) ?? {},
    };
    return s;
  }
  const args = Array.isArray(row.args) ? (row.args as string[]) : [];
  const s: McpStdioServer = {
    ...base,
    transport: "stdio",
    command: row.command ?? "",
    args,
    env: (row.env as Record<string, string>) ?? {},
  };
  return s;
}
