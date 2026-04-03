import { type NextRequest } from "next/server";

import { parseMcpServerConfig } from "@/lib/mcp/parse-server-config";
import { connectServer } from "@/lib/mcp/client-manager";

export const runtime = "nodejs";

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

  const config = parseMcpServerConfig(body);
  if (!config) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "유효한 MCP 서버 설정이 아닙니다.",
        },
      },
      { status: 400 },
    );
  }

  if (!config.enabled) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "비활성화된 서버에는 연결할 수 없습니다.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await connectServer(config);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "연결에 실패했습니다.";
    return Response.json(
      { status: "error" as const, error: message },
      { status: 500 },
    );
  }
}
