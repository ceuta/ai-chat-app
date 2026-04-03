import { type NextRequest } from "next/server";

import { mapUnknownToAppError } from "@/lib/errors";
import { callToolOnServer } from "@/lib/mcp/client-manager";
import type { McpToolCallResult } from "@/lib/types";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "잘못된 JSON 본문입니다.",
        },
      },
      { status: 400 },
    );
  }

  if (!isRecord(body)) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "요청 본문이 올바르지 않습니다.",
        },
      },
      { status: 400 },
    );
  }

  const serverId = body.serverId;
  const toolName = body.toolName;
  const args = body.args;

  if (typeof serverId !== "string" || !serverId.trim()) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "serverId가 필요합니다.",
        },
      },
      { status: 400 },
    );
  }

  if (typeof toolName !== "string" || !toolName.trim()) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "toolName이 필요합니다.",
        },
      },
      { status: 400 },
    );
  }

  const toolArgs =
    args === undefined || args === null
      ? {}
      : isRecord(args)
        ? args
        : null;

  if (toolArgs === null) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "args는 객체여야 합니다.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result: McpToolCallResult = await callToolOnServer(
      serverId.trim(),
      toolName.trim(),
      toolArgs,
      req.signal,
    );
    return Response.json(result satisfies McpToolCallResult);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "NOT_CONNECTED") {
      return Response.json(
        {
          error: {
            code: "MCP_ERROR" as const,
            message: "해당 서버에 연결되어 있지 않습니다.",
            detail: `MCP 서버 ID: ${serverId.trim()}. 설정에서 연결을 확인하세요.`,
          },
        },
        { status: 400 },
      );
    }
    const appErr = mapUnknownToAppError(err);
    return Response.json({ error: appErr }, { status: 500 });
  }
}
