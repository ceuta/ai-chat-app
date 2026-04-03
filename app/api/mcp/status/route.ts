import { type NextRequest } from "next/server";

import { getAllStatuses } from "@/lib/mcp/client-manager";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const idsParam = req.nextUrl.searchParams.get("ids");
  const filterIds = idsParam
    ? idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const statuses = getAllStatuses(filterIds);
  return Response.json({ statuses });
}
