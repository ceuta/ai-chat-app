/** Server auto-executes tools (`executing` → `completed` | `error`). Legacy: `pending` / `approved`. */
export type ToolCallStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "executing"
  | "completed"
  | "error";

/** One MCP tool invocation (streaming UI + persisted history). */
export interface ToolCallInfo {
  id: string;
  /** MCP tool name (for `tools/call`). */
  toolName: string;
  /** Gemini `FunctionDeclaration.name` / function call name (may differ if disambiguated). */
  geminiFunctionName?: string;
  serverId: string;
  serverName: string;
  args: Record<string, unknown>;
  status: ToolCallStatus;
  /** Gemini function call id (when provided by the model) */
  geminiCallId?: string;
  result?: unknown;
  error?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  /** Present on assistant messages when the model requested MCP tool calls. */
  toolCalls?: ToolCallInfo[];
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface AvatarProfile {
  name: string;
  /** data URL or empty */
  avatarUrl: string;
}

/** 무료 티어에서 선택 가능한 Gemini 모델(API ID + UI 표시명) */
export const GEMINI_MODELS = [
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number]["id"];

export function isGeminiModelId(value: string): value is GeminiModelId {
  return GEMINI_MODELS.some((m) => m.id === value);
}

/** UI·localStorage 기본 선택(무료 할당량이 다른 모델과 분리된 경우 전환용) */
export const DEFAULT_GEMINI_MODEL_ID: GeminiModelId = "gemini-2.5-flash";

// ── MCP Server Config ──

export type McpTransportType = "streamable-http" | "stdio";

interface McpServerBase {
  id: string;
  name: string;
  enabled: boolean;
  createdAt: number;
}

export interface McpHttpServer extends McpServerBase {
  transport: "streamable-http";
  url: string;
  headers?: Record<string, string>;
}

export interface McpStdioServer extends McpServerBase {
  transport: "stdio";
  command: string;
  args: string[];
  env?: Record<string, string>;
}

export type McpServerConfig = McpHttpServer | McpStdioServer;

/** Payload for creating a server (no id / createdAt). */
export type NewMcpServer =
  | Omit<McpHttpServer, "id" | "createdAt">
  | Omit<McpStdioServer, "id" | "createdAt">;

// ── MCP connection / capabilities (server-side client) ──

export type McpConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

export interface McpServerStatus {
  serverId: string;
  status: McpConnectionStatus;
  error?: string;
}

export interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpPromptInfo {
  name: string;
  description?: string;
  arguments?: {
    name: string;
    description?: string;
    required?: boolean;
  }[];
}

export interface McpResourceInfo {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface McpCapabilities {
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
}

/** Result shape from MCP `tools/call` API (subset of SDK callTool return). */
export interface McpToolCallResult {
  content: unknown;
  isError: boolean;
  structuredContent?: unknown;
}

/** One message from MCP `prompts/get` (subset for inspector API). */
export interface McpPromptMessage {
  role: "user" | "assistant";
  content: unknown;
}

export interface McpPromptResult {
  messages: McpPromptMessage[];
}

export interface McpResourceContent {
  uri: string;
  text?: string;
  blob?: string;
  mimeType?: string;
}

export interface McpResourceReadResult {
  contents: McpResourceContent[];
}
