import "server-only";

import { randomUUID } from "node:crypto";

import {
  createPartFromFunctionResponse,
  FunctionCallingConfigMode,
  type CallableTool,
  type Content,
  type FunctionCall,
  GoogleGenAI,
  mcpToTool,
  type Part,
  type Tool,
} from "@google/genai";
import {
  callToolOnServer,
  getConnectedClients,
  getConnectedToolsForServers,
  resolveRoutedTool,
  type RoutedMcpTool,
} from "@/lib/mcp/client-manager";
import type { Message, ToolCallInfo } from "@/lib/types";

const DEFAULT_MODEL = "gemini-2.5-flash-lite";

function getModelName(): string {
  return process.env.LLM_MODEL ?? DEFAULT_MODEL;
}

/** 라우트에서 검증된 모델 ID가 있으면 우선, 없으면 환경/기본값 */
function resolveModelName(override?: string): string {
  const t = override?.trim();
  return t ? t : getModelName();
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  return new GoogleGenAI({ apiKey });
}

function isResolvedToolCall(tc: ToolCallInfo): boolean {
  return (
    tc.status === "completed" ||
    tc.status === "error" ||
    tc.status === "rejected"
  );
}

/**
 * Converts chat messages to Gemini `Content[]`, expanding assistant tool rounds
 * into model (functionCall) + user (functionResponse) turns.
 */
export function messagesToContents(messages: Message[]): Content[] {
  const out: Content[] = [];

  for (const m of messages) {
    if (m.role === "user") {
      out.push({
        role: "user",
        parts: [{ text: m.content }],
      });
      continue;
    }

    const toolCalls = m.toolCalls?.filter(isResolvedToolCall) ?? [];
    if (toolCalls.length === 0) {
      out.push({
        role: "model",
        parts: [{ text: m.content }],
      });
      continue;
    }

    const modelParts: Part[] = [];
    const text = m.content.trim();
    if (text) {
      modelParts.push({ text: m.content });
    }
    for (const tc of toolCalls) {
      const callId = tc.geminiCallId ?? tc.id;
      const declName = tc.geminiFunctionName ?? tc.toolName;
      modelParts.push({
        functionCall: {
          id: callId,
          name: declName,
          args: tc.args,
        },
      });
    }

    const responseParts: Part[] = [];
    for (const tc of toolCalls) {
      const callId = tc.geminiCallId ?? tc.id;
      const name = tc.geminiFunctionName ?? tc.toolName;
      if (tc.status === "rejected") {
        responseParts.push(
          createPartFromFunctionResponse(callId, name, {
            error: { message: "사용자가 도구 실행을 거부했습니다." },
          }),
        );
      } else if (tc.status === "error") {
        responseParts.push(
          createPartFromFunctionResponse(callId, name, {
            error: { message: tc.error ?? "도구 실행 오류" },
          }),
        );
      } else {
        const payload: Record<string, unknown> =
          tc.result !== undefined && tc.result !== null && typeof tc.result === "object"
            ? { output: tc.result as Record<string, unknown> }
            : { output: { value: tc.result } };
        responseParts.push(createPartFromFunctionResponse(callId, name, payload));
      }
    }

    out.push({ role: "model", parts: modelParts });
    out.push({ role: "user", parts: responseParts });
  }

  return out;
}

/** Maps routed MCP tools to a single Gemini `Tool` with function declarations. */
export function routedMcpToolsToGeminiTools(routed: RoutedMcpTool[]): Tool[] {
  if (routed.length === 0) return [];
  const functionDeclarations = routed.map((r) => ({
    name: r.geminiFunctionName,
    description: r.description,
    parametersJsonSchema:
      r.inputSchema && Object.keys(r.inputSchema).length > 0
        ? r.inputSchema
        : { type: "object", properties: {} },
  }));
  return [{ functionDeclarations }];
}

function buildAiNameInstruction(aiName: string): string {
  const trimmed = aiName.trim();
  if (!trimmed) return "";
  return `너의 이름은 "${trimmed}"이다. 자기소개나 이름을 물으면 이 이름으로 답하고, 응답에서 일관되게 이 이름을 사용해라.`;
}

export type StreamChatYield = string | { functionCalls: FunctionCall[] };

const MAX_TOOL_ROUNDS = 10;

/** One tool invocation emitted before execution (for SSE / UI). */
export interface ToolCallStreamEvent {
  id: string;
  toolName: string;
  geminiFunctionName: string;
  serverId: string;
  serverName: string;
  args: Record<string, unknown>;
  geminiCallId?: string;
}

/** Result of a tool invocation (for SSE / UI). */
export interface ToolResultStreamEvent {
  id: string;
  toolName: string;
  serverId: string;
  serverName: string;
  result?: unknown;
  error?: string;
  isError: boolean;
}

export type StreamChatWithToolsYield =
  | string
  | { toolCall: ToolCallStreamEvent }
  | { toolResult: ToolResultStreamEvent };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function summarizePartForUi(part: Part): {
  result?: unknown;
  error?: string;
  isError: boolean;
} {
  const fr = part.functionResponse;
  if (!fr) {
    return { isError: true, error: "응답 없음" };
  }
  const resp = fr.response;
  if (resp && typeof resp === "object" && resp !== null && "error" in resp) {
    return {
      isError: true,
      error: JSON.stringify((resp as { error: unknown }).error),
    };
  }
  return { result: resp ?? fr, isError: false };
}

async function buildResponsePartsFromRouted(
  calls: FunctionCall[],
  routed: RoutedMcpTool[],
  signal: AbortSignal | undefined,
): Promise<Part[]> {
  const parts: Part[] = [];
  for (const fc of calls) {
    const name = fc.name ?? "";
    const callId = fc.id ?? randomUUID();
    const routedTool = resolveRoutedTool(routed, name);
    if (!routedTool) {
      parts.push(
        createPartFromFunctionResponse(callId, name, {
          error: { message: "도구 라우팅을 찾을 수 없습니다." },
        }),
      );
      continue;
    }
    try {
      const raw = await callToolOnServer(
        routedTool.serverId,
        routedTool.mcpToolName,
        (fc.args ?? {}) as Record<string, unknown>,
        signal,
      );
      if (raw.isError) {
        parts.push(
          createPartFromFunctionResponse(callId, name, {
            error: { message: JSON.stringify(raw.content) },
          }),
        );
      } else {
        const payload: Record<string, unknown> =
          raw.structuredContent !== undefined &&
          raw.structuredContent !== null &&
          typeof raw.structuredContent === "object"
            ? (raw.structuredContent as Record<string, unknown>)
            : {
                output: {
                  content: raw.content,
                  structuredContent: raw.structuredContent,
                },
              };
        parts.push(createPartFromFunctionResponse(callId, name, payload));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      parts.push(
        createPartFromFunctionResponse(callId, name, {
          error: { message: msg },
        }),
      );
    }
  }
  return parts;
}

/**
 * Streams assistant text and MCP tool rounds. Uses `mcpToTool` when exactly one
 * server is connected; otherwise uses routed function declarations (unique names
 * per server). Tools are executed on the server and results are streamed to the client.
 */
export async function* streamChatWithTools(
  messages: Message[],
  signal: AbortSignal | undefined,
  options: {
    systemInstruction?: string;
    mcpServerIds: string[];
    mcpServerNames: Record<string, string>;
    /** 클라이언트에서 선택한 모델(서버에서 허용 목록 검증 후 전달) */
    model?: string;
  },
): AsyncGenerator<StreamChatWithToolsYield, void, undefined> {
  if (messages.length === 0) {
    return;
  }

  const sys = options.systemInstruction?.trim();
  const clients = getConnectedClients(options.mcpServerIds);

  if (clients.length === 0) {
    yield* yieldTextOnlyFromStreamChat(messages, signal, sys, options.model);
    return;
  }

  let geminiTools: Tool[];
  let callableTool: CallableTool | null = null;
  let routed: RoutedMcpTool[] | null = null;
  /** When using `mcpToTool`, the single connected server id (for UI labels). */
  let singleConnectedServerId: string | undefined;

  if (clients.length === 1) {
    singleConnectedServerId = options.mcpServerIds.find(
      (id) => getConnectedClients([id]).length > 0,
    );
    if (!singleConnectedServerId) {
      yield* yieldTextOnlyFromStreamChat(messages, signal, sys, options.model);
      return;
    }
    callableTool = mcpToTool(
      clients[0] as Parameters<typeof mcpToTool>[0],
    );
    geminiTools = [await callableTool.tool()];
  } else {
    routed = await getConnectedToolsForServers(
      options.mcpServerIds,
      options.mcpServerNames,
    );
    if (routed.length === 0) {
      yield* yieldTextOnlyFromStreamChat(messages, signal, sys, options.model);
      return;
    }
    geminiTools = routedMcpToolsToGeminiTools(routed);
  }

  const hasTools = geminiTools.length > 0;
  if (!hasTools) {
    yield* yieldTextOnlyFromStreamChat(messages, signal, sys, options.model);
    return;
  }

  const ai = getClient();
  const modelName = resolveModelName(options.model);
  const contents: Content[] = messagesToContents(messages);
  let round = 0;

  while (round < MAX_TOOL_ROUNDS) {
    round += 1;

    try {
      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          abortSignal: signal,
          ...(sys ? { systemInstruction: sys } : {}),
          tools: geminiTools,
          toolConfig: {
            functionCallingConfig: {
              mode: FunctionCallingConfigMode.AUTO,
            },
          },
          automaticFunctionCalling: { disable: true },
        },
      });

      let accumulatedText = "";
      let lastChunk: Awaited<ReturnType<typeof stream.next>>["value"] | undefined;

      for await (const chunk of stream) {
        lastChunk = chunk;
        const text = chunk.text;
        if (text) {
          accumulatedText += text;
          yield text;
        }
      }

      const calls = lastChunk?.functionCalls;
      if (!calls || calls.length === 0) {
        return;
      }

      const idByGeminiCallId = new Map<string, string>();
      for (const fc of calls) {
        const id = randomUUID();
        const geminiName = fc.name ?? "";
        const key = fc.id ?? id;
        idByGeminiCallId.set(key, id);

        let toolName = geminiName;
        let serverId = "";
        let serverName = "";

        if (callableTool && singleConnectedServerId) {
          serverId = singleConnectedServerId;
          serverName =
            options.mcpServerNames[singleConnectedServerId]?.trim() ||
            singleConnectedServerId ||
            "MCP";
          toolName = geminiName;
        } else if (routed) {
          const rt = resolveRoutedTool(routed, geminiName);
          toolName = rt?.mcpToolName ?? geminiName;
          serverId = rt?.serverId ?? "";
          serverName = rt?.serverName ?? "";
        }

        yield {
          toolCall: {
            id,
            toolName,
            geminiFunctionName: geminiName,
            serverId,
            serverName,
            args: (fc.args ?? {}) as Record<string, unknown>,
            geminiCallId: fc.id,
          },
        };
      }

      let responseParts: Part[];
      if (callableTool) {
        responseParts = await callableTool.callTool(calls);
      } else {
        responseParts = await buildResponsePartsFromRouted(
          calls,
          routed!,
          signal,
        );
      }

      for (let i = 0; i < calls.length; i++) {
        const fc = calls[i];
        const part = responseParts[i];
        const key = fc.id ?? "";
        const id = idByGeminiCallId.get(key) ?? randomUUID();

        let toolName = fc.name ?? "";
        let serverId = "";
        let serverName = "";
        if (callableTool && singleConnectedServerId) {
          serverId = singleConnectedServerId;
          serverName =
            options.mcpServerNames[singleConnectedServerId]?.trim() ||
            singleConnectedServerId ||
            "MCP";
          toolName = fc.name ?? "";
        } else if (routed) {
          const rt = resolveRoutedTool(routed, fc.name ?? "");
          toolName = rt?.mcpToolName ?? (fc.name ?? "");
          serverId = rt?.serverId ?? "";
          serverName = rt?.serverName ?? "";
        }

        const summary = part
          ? summarizePartForUi(part)
          : { isError: true, error: "응답 없음" };

        yield {
          toolResult: {
            id,
            toolName,
            serverId,
            serverName,
            result: summary.result,
            error: summary.error,
            isError: summary.isError,
          },
        };
      }

      const modelParts: Part[] = [];
      if (accumulatedText.trim()) {
        modelParts.push({ text: accumulatedText });
      }
      for (const fc of calls) {
        modelParts.push({
          functionCall: {
            id: fc.id,
            name: fc.name,
            args: fc.args,
          },
        });
      }
      contents.push({ role: "model", parts: modelParts });
      contents.push({ role: "user", parts: responseParts });
    } catch (err) {
      const base = err instanceof Error ? err.message : String(err);
      const wrapped = new Error(
        `도구 호출 ${round}라운드 중 오류: ${base}`,
      );
      if (isRecord(err) && typeof err.status === "number") {
        (wrapped as { status?: number }).status = err.status;
      }
      throw wrapped;
    }
  }
}

/**
 * Stream assistant text for the given conversation (last message must be from the user).
 * When MCP tools are provided, yields a final `{ functionCalls }` object if the model requests tools.
 */
export async function* streamChat(
  messages: Message[],
  signal?: AbortSignal,
  options?: {
    systemInstruction?: string;
    tools?: Tool[];
    model?: string;
  },
): AsyncGenerator<StreamChatYield, void, undefined> {
  if (messages.length === 0) {
    return;
  }

  const ai = getClient();
  const contents = messagesToContents(messages);
  const sys = options?.systemInstruction?.trim();
  const tools = options?.tools;
  const hasTools = tools && tools.length > 0;
  const modelName = resolveModelName(options?.model);

  const stream = await ai.models.generateContentStream({
    model: modelName,
    contents,
    config: {
      abortSignal: signal,
      ...(sys ? { systemInstruction: sys } : {}),
      ...(hasTools
        ? {
            tools,
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.AUTO,
              },
            },
            automaticFunctionCalling: { disable: true },
          }
        : {}),
    },
  });

  let lastChunk: Awaited<ReturnType<typeof stream.next>>["value"] | undefined;

  for await (const chunk of stream) {
    lastChunk = chunk;
    const text = chunk.text;
    if (text) {
      yield text;
    }
  }

  const calls = lastChunk?.functionCalls;
  if (calls && calls.length > 0) {
    yield { functionCalls: calls };
  }
}

async function* yieldTextOnlyFromStreamChat(
  messages: Message[],
  signal: AbortSignal | undefined,
  sys?: string,
  model?: string,
): AsyncGenerator<string, void, undefined> {
  for await (const y of streamChat(messages, signal, {
    systemInstruction: sys,
    model,
  })) {
    if (typeof y === "string") {
      yield y;
    }
  }
}

const TITLE_MAX_MESSAGES = 4;

/** Generate a short chat title (Korean) from recent messages. */
export async function generateTitle(
  messages: Message[],
  signal?: AbortSignal,
  options?: { model?: string },
): Promise<string> {
  if (messages.length === 0) {
    return "새 채팅";
  }

  const slice = messages.slice(0, TITLE_MAX_MESSAGES);
  const lines = slice.map((m) => {
    const role = m.role === "user" ? "사용자" : "어시스턴트";
    return `${role}: ${m.content}`;
  });

  const prompt = `아래는 채팅의 앞부분이다. 이 대화를 가장 잘 나타내는 제목을 한국어로 짧게(공백 포함 20자 이내) 한 줄로만 출력해라. 따옴표·번호·설명 없이 제목 텍스트만.

${lines.join("\n\n")}`;

  const ai = getClient();
  const modelName = resolveModelName(options?.model);
  const response = await ai.models.generateContent({
    model: modelName,
    contents: prompt,
    config: {
      abortSignal: signal,
      temperature: 0.4,
    },
  });

  const raw = response.text?.trim() ?? "";
  const cleaned = raw.replace(/^["']|["']$/g, "").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 40) || "새 채팅";
}

export { buildAiNameInstruction };
