import { type NextRequest } from "next/server";

import { mapUnknownToAppError } from "@/lib/errors";
import { getCapabilities } from "@/lib/mcp/client-manager";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ serverId: string }> },
) {
  const { serverId } = await context.params;
  if (!serverId) {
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

  try {
    const caps = await getCapabilities(serverId);
    return Response.json(caps);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "NOT_CONNECTED") {
      return Response.json(
        {
          error: {
            code: "MCP_ERROR" as const,
            message: "해당 서버에 연결되어 있지 않습니다.",
            detail: `MCP 서버 ID: ${serverId}. 설정에서 연결을 확인하세요.`,
          },
        },
        { status: 400 },
      );
    }
    const appErr = mapUnknownToAppError(err);
    return Response.json({ error: appErr }, { status: 500 });
  }
}
