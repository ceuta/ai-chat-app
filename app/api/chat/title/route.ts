import { type NextRequest } from "next/server";
import { mapUnknownToAppError } from "@/lib/errors";
import { generateTitle } from "@/lib/llm/gemini";
import { isGeminiModelId, type Message } from "@/lib/types";

export const runtime = "nodejs";

const MAX_MESSAGES = 4;

function isMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === "string" &&
    (m.role === "user" || m.role === "assistant") &&
    typeof m.content === "string" &&
    typeof m.createdAt === "number"
  );
}

function isMessageArray(data: unknown): data is Message[] {
  return Array.isArray(data) && data.every(isMessage);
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

  const messages = (body as { messages?: unknown }).messages;
  if (!isMessageArray(messages) || messages.length === 0) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "messages는 비어 있지 않은 배열이어야 합니다.",
        },
      },
      { status: 400 },
    );
  }

  const rawModel = (body as { model?: unknown }).model;
  const model =
    typeof rawModel === "string" && isGeminiModelId(rawModel)
      ? rawModel
      : undefined;
  if (rawModel !== undefined && model === undefined) {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "지원하지 않는 모델입니다.",
        },
      },
      { status: 400 },
    );
  }

  const slice = messages.slice(0, MAX_MESSAGES);

  try {
    const title = await generateTitle(slice, req.signal, { model });
    return Response.json({ title });
  } catch (err) {
    const appErr = mapUnknownToAppError(err);
    return Response.json({ error: appErr }, { status: 500 });
  }
}
