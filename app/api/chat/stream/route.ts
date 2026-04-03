import { type NextRequest } from "next/server";

import { mapUnknownToAppError } from "@/lib/errors";
import { buildAiNameInstruction, streamChatWithTools } from "@/lib/llm/gemini";
import { isGeminiModelId, type Message, type ToolCallInfo } from "@/lib/types";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isToolCallInfo(value: unknown): value is ToolCallInfo {
  if (!isRecord(value)) return false;
  const t = value;
  return (
    typeof t.id === "string" &&
    typeof t.toolName === "string" &&
    typeof t.serverId === "string" &&
    typeof t.serverName === "string" &&
    isRecord(t.args) &&
    typeof t.status === "string" &&
    (t.geminiFunctionName === undefined ||
      typeof t.geminiFunctionName === "string")
  );
}

function isMessage(value: unknown): value is Message {
  if (!isRecord(value)) return false;
  const m = value;
  if (
    typeof m.id !== "string" ||
    (m.role !== "user" && m.role !== "assistant") ||
    typeof m.content !== "string" ||
    typeof m.createdAt !== "number"
  ) {
    return false;
  }
  if (m.toolCalls !== undefined) {
    if (!Array.isArray(m.toolCalls) || !m.toolCalls.every(isToolCallInfo)) {
      return false;
    }
  }
  return true;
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

  const aiName = (body as { aiName?: unknown }).aiName;
  const systemInstruction =
    typeof aiName === "string" && aiName.trim()
      ? buildAiNameInstruction(aiName)
      : undefined;

  const rawIds = (body as { mcpServerIds?: unknown }).mcpServerIds;
  const mcpServerIds =
    Array.isArray(rawIds) && rawIds.every((x) => typeof x === "string")
      ? (rawIds as string[])
      : [];

  const rawNames = (body as { mcpServerNames?: unknown }).mcpServerNames;
  const mcpServerNames =
    rawNames !== undefined &&
    rawNames !== null &&
    typeof rawNames === "object" &&
    !Array.isArray(rawNames)
      ? (rawNames as Record<string, string>)
      : {};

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

  const last = messages[messages.length - 1];
  if (last.role !== "user") {
    return Response.json(
      {
        error: {
          code: "SERVER_ERROR" as const,
          message: "마지막 메시지는 사용자 메시지여야 합니다.",
        },
      },
      { status: 400 },
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChatWithTools(messages, req.signal, {
          systemInstruction,
          mcpServerIds,
          mcpServerNames,
          model,
        })) {
          if (typeof chunk === "string") {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text: chunk })}\n\n`),
            );
          } else if ("toolCall" in chunk) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ toolCall: chunk.toolCall })}\n\n`,
              ),
            );
          } else if ("toolResult" in chunk) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ toolResult: chunk.toolResult })}\n\n`,
              ),
            );
          }
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`),
        );
        controller.close();
      } catch (err) {
        const appErr = mapUnknownToAppError(err);
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: appErr })}\n\n`),
          );
          controller.close();
        } catch {
          controller.error(err instanceof Error ? err : new Error(String(err)));
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
