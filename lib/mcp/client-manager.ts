import "server-only";

import {
  Client,
  getDefaultEnvironment,
  StdioClientTransport,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type {
  McpCapabilities,
  McpConnectionStatus,
  McpPromptInfo,
  McpPromptMessage,
  McpPromptResult,
  McpResourceInfo,
  McpResourceReadResult,
  McpServerConfig,
  McpServerStatus,
  McpToolCallResult,
  McpToolInfo,
} from "@/lib/types";

interface ManagedConnection {
  client: Client;
  status: McpConnectionStatus;
  error?: string;
}

const MCP_CONNECTIONS_GLOBAL_KEY = "__aiChatAppMcpConnections";

function getConnectionsMap(): Map<string, ManagedConnection> {
  const g = globalThis as Record<string, unknown>;
  if (!g[MCP_CONNECTIONS_GLOBAL_KEY]) {
    g[MCP_CONNECTIONS_GLOBAL_KEY] = new Map<string, ManagedConnection>();
  }
  return g[MCP_CONNECTIONS_GLOBAL_KEY] as Map<string, ManagedConnection>;
}

const connections = getConnectionsMap();

const noopJsonSchemaValidator: NonNullable<
  ConstructorParameters<typeof Client>[1]
>["jsonSchemaValidator"] = {
  getValidator:
    <T>(_schema: unknown) =>
    (data: unknown):
      | { valid: true; data: T; errorMessage: undefined }
      | { valid: false; data: undefined; errorMessage: string } => ({
      valid: true,
      data: data as T,
      errorMessage: undefined,
    }),
};

function createTransport(config: McpServerConfig) {
  if (config.transport === "streamable-http") {
    const headers = new Headers();
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers.set(key, value);
    }
    return new StreamableHTTPClientTransport(new URL(config.url), {
      requestInit: { headers },
    });
  }
  return new StdioClientTransport({
    command: config.command,
    args: config.args,
    env: { ...getDefaultEnvironment(), ...(config.env ?? {}) },
  });
}

function toPlainRecord(value: unknown): Record<string, unknown> | undefined {
  if (value === null || value === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

async function collectAllTools(client: Client): Promise<McpToolInfo[]> {
  const out: McpToolInfo[] = [];
  let cursor: string | undefined;
  do {
    const { tools, nextCursor } = await client.listTools({ cursor });
    for (const t of tools) {
      out.push({
        name: t.name,
        description: t.description,
        inputSchema: toPlainRecord(t.inputSchema),
      });
    }
    cursor = nextCursor;
  } while (cursor);
  return out;
}

async function collectAllPrompts(client: Client): Promise<McpPromptInfo[]> {
  const out: McpPromptInfo[] = [];
  let cursor: string | undefined;
  do {
    const { prompts, nextCursor } = await client.listPrompts({ cursor });
    for (const p of prompts) {
      out.push({
        name: p.name,
        description: p.description,
        arguments: p.arguments,
      });
    }
    cursor = nextCursor;
  } while (cursor);
  return out;
}

async function collectAllResources(client: Client): Promise<McpResourceInfo[]> {
  const out: McpResourceInfo[] = [];
  let cursor: string | undefined;
  do {
    const { resources, nextCursor } = await client.listResources({ cursor });
    for (const r of resources) {
      out.push({
        uri: r.uri,
        name: r.name,
        description: r.description,
        mimeType: r.mimeType,
      });
    }
    cursor = nextCursor;
  } while (cursor);
  return out;
}

export async function connectServer(
  config: McpServerConfig,
): Promise<{ status: McpConnectionStatus; error?: string }> {
  await disconnectServer(config.id);

  const client = new Client({
    name: "ai-chat-app",
    version: "0.1.0",
  }, { jsonSchemaValidator: noopJsonSchemaValidator });

  connections.set(config.id, { client, status: "connecting" });

  try {
    const transport = createTransport(config);

    client.onerror = (err: Error) => {
      const entry = connections.get(config.id);
      if (entry) {
        entry.status = "error";
        entry.error = err.message;
      }
    };

    client.onclose = () => {
      connections.delete(config.id);
    };

    await client.connect(transport);

    const entry = connections.get(config.id);
    if (entry) {
      entry.status = "connected";
      entry.error = undefined;
    }

    return { status: "connected" };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      await client.close();
    } catch {
      // ignore
    }
    connections.delete(config.id);
    return { status: "error", error: message };
  }
}

export async function disconnectServer(id: string): Promise<void> {
  const entry = connections.get(id);
  if (!entry) return;
  try {
    await entry.client.close();
  } catch {
    // ignore
  }
  connections.delete(id);
}

export function getStatus(id: string): McpServerStatus {
  const entry = connections.get(id);
  if (!entry) {
    return { serverId: id, status: "disconnected" };
  }
  return {
    serverId: id,
    status: entry.status,
    error: entry.error,
  };
}

export function getAllStatuses(filterIds?: string[]): McpServerStatus[] {
  if (filterIds && filterIds.length > 0) {
    return filterIds.map((id) => getStatus(id));
  }
  return Array.from(connections.entries()).map(([serverId, e]) => ({
    serverId,
    status: e.status,
    error: e.error,
  }));
}

export async function getCapabilities(id: string): Promise<McpCapabilities> {
  const entry = connections.get(id);
  if (!entry || entry.status !== "connected") {
    throw new Error("NOT_CONNECTED");
  }

  const { client } = entry;

  const tools = await collectAllTools(client).catch(() => [] as McpToolInfo[]);
  const prompts = await collectAllPrompts(client).catch(
    () => [] as McpPromptInfo[],
  );
  const resources = await collectAllResources(client).catch(
    () => [] as McpResourceInfo[],
  );

  return { tools, prompts, resources };
}

/** One MCP tool routed for Gemini function calling (unique `geminiFunctionName`). */
export interface RoutedMcpTool {
  geminiFunctionName: string;
  mcpToolName: string;
  serverId: string;
  serverName: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

function makeUniqueGeminiName(
  mcpToolName: string,
  serverId: string,
  used: Set<string>,
): string {
  let candidate = mcpToolName.replace(/[^a-zA-Z0-9_.:-]/g, "_").slice(0, 64);
  if (!candidate) candidate = "tool";
  if (!/^[A-Za-z_]/.test(candidate)) {
    candidate = `fn_${candidate}`.slice(0, 64);
  }
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  const suffix = serverId.replace(/-/g, "").slice(0, 8);
  const withSuffix = `${candidate}__${suffix}`.slice(0, 64);
  used.add(withSuffix);
  return withSuffix;
}

/**
 * Lists tools from connected MCP servers for the given server ids.
 * Assigns unique Gemini function names when the same MCP tool name appears on multiple servers.
 */
export async function getConnectedToolsForServers(
  serverIds: string[],
  serverNameById: Record<string, string>,
): Promise<RoutedMcpTool[]> {
  const out: RoutedMcpTool[] = [];
  const usedNames = new Set<string>();

  for (const serverId of serverIds) {
    const entry = connections.get(serverId);
    if (!entry || entry.status !== "connected") continue;

    const tools = await collectAllTools(entry.client).catch(
      () => [] as McpToolInfo[],
    );
    const serverName = serverNameById[serverId]?.trim() || serverId;

    for (const t of tools) {
      const geminiFunctionName = makeUniqueGeminiName(
        t.name,
        serverId,
        usedNames,
      );
      out.push({
        geminiFunctionName,
        mcpToolName: t.name,
        serverId,
        serverName,
        description: t.description,
        inputSchema: t.inputSchema,
      });
    }
  }

  return out;
}

/** Resolve routing after a Gemini function call by declaration name. */
export function resolveRoutedTool(
  routed: RoutedMcpTool[],
  geminiFunctionName: string,
): RoutedMcpTool | undefined {
  return routed.find((r) => r.geminiFunctionName === geminiFunctionName);
}

/**
 * Connected MCP SDK clients in the same order as `serverIds` (skipped if not connected).
 * Used with `mcpToTool` from `@google/genai` (single-client case).
 */
export function getConnectedClients(serverIds: string[]): Client[] {
  const out: Client[] = [];
  for (const id of serverIds) {
    const entry = connections.get(id);
    if (entry?.status === "connected") {
      out.push(entry.client);
    }
  }
  return out;
}

export async function callToolOnServer(
  serverId: string,
  toolName: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<McpToolCallResult> {
  const entry = connections.get(serverId);
  if (!entry || entry.status !== "connected") {
    throw new Error("NOT_CONNECTED");
  }

  const raw = await entry.client.callTool(
    { name: toolName, arguments: args },
    { signal },
  );

  const isError = Boolean(raw.isError);
  const content = raw.content as unknown;
  const structuredContent = raw.structuredContent as unknown | undefined;

  return { content, isError, structuredContent };
}

function toPlainJson(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value)) as unknown;
  } catch {
    return String(value);
  }
}

function promptArgsToStringRecord(
  args: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === undefined || v === null) continue;
    out[k] = typeof v === "string" ? v : JSON.stringify(v);
  }
  return out;
}

export async function getPromptOnServer(
  serverId: string,
  name: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<McpPromptResult> {
  const entry = connections.get(serverId);
  if (!entry || entry.status !== "connected") {
    throw new Error("NOT_CONNECTED");
  }

  const result = await entry.client.getPrompt(
    {
      name,
      arguments: promptArgsToStringRecord(args),
    },
    { signal },
  );

  const messages: McpPromptMessage[] = result.messages.map((m) => ({
    role: m.role,
    content: toPlainJson(m.content),
  }));

  return { messages };
}

export async function readResourceOnServer(
  serverId: string,
  uri: string,
  signal?: AbortSignal,
): Promise<McpResourceReadResult> {
  const entry = connections.get(serverId);
  if (!entry || entry.status !== "connected") {
    throw new Error("NOT_CONNECTED");
  }

  const result = await entry.client.readResource({ uri }, { signal });

  const contents = result.contents.map((c) => {
    if ("text" in c && typeof (c as { text?: string }).text === "string") {
      const t = c as { uri: string; text: string; mimeType?: string };
      return {
        uri: t.uri,
        text: t.text,
        mimeType: t.mimeType,
      };
    }
    if ("blob" in c && typeof (c as { blob?: string }).blob === "string") {
      const b = c as { uri: string; blob: string; mimeType?: string };
      return {
        uri: b.uri,
        blob: b.blob,
        mimeType: b.mimeType,
      };
    }
    return { uri: (c as { uri: string }).uri };
  });

  return { contents };
}
