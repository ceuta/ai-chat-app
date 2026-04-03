import "server-only";

import type { McpServerConfig } from "@/lib/types";

function isStringRecord(value: unknown): value is Record<string, string> {
  if (typeof value !== "object" || value === null) return false;
  return Object.values(value as Record<string, unknown>).every(
    (v) => typeof v === "string",
  );
}

/** Validate JSON body as {@link McpServerConfig}. */
export function parseMcpServerConfig(body: unknown): McpServerConfig | null {
  if (typeof body !== "object" || body === null) return null;
  const o = body as Record<string, unknown>;
  if (typeof o.id !== "string" || o.id.length === 0) return null;
  if (typeof o.name !== "string") return null;
  if (typeof o.enabled !== "boolean") return null;
  if (typeof o.createdAt !== "number") return null;

  if (o.transport === "streamable-http") {
    if (typeof o.url !== "string" || o.url.length === 0) return null;
    if (o.headers !== undefined && !isStringRecord(o.headers)) return null;
    return {
      id: o.id,
      name: o.name,
      enabled: o.enabled,
      createdAt: o.createdAt,
      transport: "streamable-http",
      url: o.url,
      ...(o.headers !== undefined
        ? { headers: o.headers as Record<string, string> }
        : {}),
    };
  }

  if (o.transport === "stdio") {
    if (typeof o.command !== "string" || o.command.length === 0) return null;
    if (!Array.isArray(o.args)) return null;
    if (!o.args.every((a): a is string => typeof a === "string")) return null;
    if (o.env !== undefined && !isStringRecord(o.env)) return null;
    return {
      id: o.id,
      name: o.name,
      enabled: o.enabled,
      createdAt: o.createdAt,
      transport: "stdio",
      command: o.command,
      args: o.args,
      ...(o.env !== undefined ? { env: o.env as Record<string, string> } : {}),
    };
  }

  return null;
}
