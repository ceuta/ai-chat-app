import { type NextRequest } from "next/server";

import { disconnectServer } from "@/lib/mcp/client-manager";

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

  const serverId = (body as { serverId?: unknown }).serverId;
  if (typeof serverId !== "string" || serverId.length === 0) {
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

  await disconnectServer(serverId);
  return Response.json({ ok: true as const });
}
