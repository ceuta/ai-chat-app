"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { AppError, AppErrorCode } from "@/lib/errors";
import { chatMessagesStorageKey } from "@/lib/storage";
import {
  DEFAULT_GEMINI_MODEL_ID,
  type Message,
  type ToolCallInfo,
} from "@/lib/types";
import { useLocalStorage } from "./use-local-storage";

const APP_ERROR_CODES: readonly AppErrorCode[] = [
  "UNAUTHORIZED",
  "RATE_LIMITED",
  "SERVER_ERROR",
  "MCP_ERROR",
];

function isAppErrorCode(s: unknown): s is AppErrorCode {
  return (
    typeof s === "string" &&
    (APP_ERROR_CODES as readonly string[]).includes(s)
  );
}

const EMPTY_MESSAGES: Message[] = [];

function parseSseJson(line: string): unknown | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data: ")) return null;
  try {
    return JSON.parse(trimmed.slice(6)) as unknown;
  } catch {
    return null;
  }
}

function isErrorPayload(v: unknown): v is { error: AppError } {
  if (typeof v !== "object" || v === null || !("error" in v)) {
    return false;
  }
  const e = (v as { error: unknown }).error;
  if (typeof e !== "object" || e === null) return false;
  const err = e as Record<string, unknown>;
  if (!isAppErrorCode(err.code) || typeof err.message !== "string") {
    return false;
  }
  if (err.detail !== undefined && typeof err.detail !== "string") {
    return false;
  }
  return true;
}

function parseJsonError(data: unknown): AppError | null {
  if (
    typeof data !== "object" ||
    data === null ||
    !("error" in data) ||
    typeof (data as { error: unknown }).error !== "object" ||
    (data as { error: unknown }).error === null
  ) {
    return null;
  }
  const e = (data as { error: Record<string, unknown> }).error;
  const message =
    typeof e.message === "string" ? e.message : "요청에 실패했습니다.";
  const detail = typeof e.detail === "string" ? e.detail : undefined;
  if (isAppErrorCode(e.code)) {
    return { code: e.code, message, ...(detail ? { detail } : {}) };
  }
  return { code: "SERVER_ERROR", message, ...(detail ? { detail } : {}) };
}

export interface StreamCompletePayload {
  sessionId: string;
  messages: Message[];
  /** 첫 사용자 메시지 이후 첫 어시스턴트 응답까지 완료된 경우 */
  isFirstExchange: boolean;
  /** 대화·제목 생성에 사용된 Gemini 모델 ID */
  model: string;
}

export interface UseChatOptions {
  aiName?: string;
  /** Connected MCP server ids to expose tools from (must match server-side connections). */
  mcpServerIds?: string[];
  mcpServerNames?: Record<string, string>;
  /** Gemini API 모델 ID (`GEMINI_MODELS` 중 하나) */
  model?: string;
  onStreamComplete?: (payload: StreamCompletePayload) => void;
}

export function useChat(sessionId: string, options?: UseChatOptions) {
  const storageKey = sessionId
    ? chatMessagesStorageKey(sessionId)
    : "chat-messages:__none__";

  const onStreamCompleteRef = useRef(options?.onStreamComplete);
  useEffect(() => {
    onStreamCompleteRef.current = options?.onStreamComplete;
  }, [options?.onStreamComplete]);

  const aiNameRef = useRef(options?.aiName);
  useEffect(() => {
    aiNameRef.current = options?.aiName;
  }, [options?.aiName]);

  const mcpServerIdsRef = useRef(options?.mcpServerIds ?? []);
  useEffect(() => {
    mcpServerIdsRef.current = options?.mcpServerIds ?? [];
  }, [options?.mcpServerIds]);

  const mcpServerNamesRef = useRef(options?.mcpServerNames ?? {});
  useEffect(() => {
    mcpServerNamesRef.current = options?.mcpServerNames ?? {};
  }, [options?.mcpServerNames]);

  const modelRef = useRef(options?.model ?? DEFAULT_GEMINI_MODEL_ID);
  useEffect(() => {
    modelRef.current = options?.model ?? DEFAULT_GEMINI_MODEL_ID;
  }, [options?.model]);

  const [messages, setMessages] = useLocalStorage<Message[]>(
    storageKey,
    EMPTY_MESSAGES,
  );
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  /** Title generation: first user turn until assistant reply fully finishes. */
  const isFirstExchangeRef = useRef(false);

  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const runStream = useCallback(
    async (
      bodyMessages: Message[],
      assistantMsgId: string,
      revertTo: Message[],
    ): Promise<boolean> => {
      abortRef.current = new AbortController();

      try {
        const res = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: bodyMessages,
            aiName: aiNameRef.current,
            mcpServerIds: mcpServerIdsRef.current,
            mcpServerNames: mcpServerNamesRef.current,
            model: modelRef.current,
          }),
          signal: abortRef.current.signal,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          const parsed = parseJsonError(data);
          setError(
            parsed ?? {
              code: "SERVER_ERROR",
              message: "요청에 실패했습니다.",
            },
          );
          setMessages(revertTo);
          return false;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          setError({
            code: "SERVER_ERROR",
            message: "응답 본문이 없습니다.",
          });
          setMessages(revertTo);
          return false;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const segments = buffer.split("\n\n");
          buffer = segments.pop() ?? "";

          for (const segment of segments) {
            const payload = parseSseJson(segment);
            if (payload === null) continue;

            if (isErrorPayload(payload)) {
              setError(payload.error);
              setMessages(revertTo);
              return false;
            }

            if (
              typeof payload === "object" &&
              payload !== null &&
              "text" in payload &&
              typeof (payload as { text: unknown }).text === "string"
            ) {
              const chunk = (payload as { text: string }).text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: m.content + chunk }
                    : m,
                ),
              );
            }

            if (
              typeof payload === "object" &&
              payload !== null &&
              "toolCall" in payload &&
              typeof (payload as { toolCall?: unknown }).toolCall === "object" &&
              (payload as { toolCall: unknown }).toolCall !== null
            ) {
              const tc = (payload as { toolCall: Record<string, unknown> })
                .toolCall;
              const id = typeof tc.id === "string" ? tc.id : "";
              const toolName =
                typeof tc.toolName === "string" ? tc.toolName : "";
              const geminiFunctionName =
                typeof tc.geminiFunctionName === "string"
                  ? tc.geminiFunctionName
                  : undefined;
              const serverId =
                typeof tc.serverId === "string" ? tc.serverId : "";
              const serverName =
                typeof tc.serverName === "string" ? tc.serverName : "";
              const args =
                tc.args !== undefined &&
                tc.args !== null &&
                typeof tc.args === "object" &&
                !Array.isArray(tc.args)
                  ? (tc.args as Record<string, unknown>)
                  : {};
              const geminiCallId =
                typeof tc.geminiCallId === "string"
                  ? tc.geminiCallId
                  : undefined;

              const row: ToolCallInfo = {
                id,
                toolName,
                geminiFunctionName,
                serverId,
                serverName,
                args,
                status: "executing",
                geminiCallId,
              };

              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, toolCalls: [...(m.toolCalls ?? []), row] }
                    : m,
                ),
              );
            }

            if (
              typeof payload === "object" &&
              payload !== null &&
              "toolResult" in payload &&
              typeof (payload as { toolResult?: unknown }).toolResult ===
                "object" &&
              (payload as { toolResult: unknown }).toolResult !== null
            ) {
              const tr = (payload as { toolResult: Record<string, unknown> })
                .toolResult;
              const id = typeof tr.id === "string" ? tr.id : "";
              const isError = Boolean(tr.isError);
              const errMsg =
                typeof tr.error === "string" ? tr.error : undefined;

              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== assistantMsgId) return m;
                  return {
                    ...m,
                    toolCalls: m.toolCalls?.map((c) =>
                      c.id === id
                        ? {
                            ...c,
                            status: isError
                              ? ("error" as const)
                              : ("completed" as const),
                            error: isError ? errMsg : undefined,
                            result: isError ? undefined : tr.result,
                          }
                        : c,
                    ),
                  };
                }),
              );
            }

            if (
              typeof payload === "object" &&
              payload !== null &&
              "done" in payload &&
              (payload as { done?: unknown }).done === true
            ) {
              // handled after loop via final messages
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          setMessages(revertTo);
          return false;
        }
        setError({
          code: "SERVER_ERROR",
          message: "문제가 발생했습니다. 다시 시도해 주세요.",
        });
        setMessages(revertTo);
        return false;
      } finally {
        abortRef.current = null;
      }

      setMessages((prev) => {
        const assistant = prev.find((m) => m.id === assistantMsgId);
        if (assistant) {
          const first = isFirstExchangeRef.current;
          isFirstExchangeRef.current = false;
          queueMicrotask(() => {
            onStreamCompleteRef.current?.({
              sessionId,
              messages: prev,
              isFirstExchange: first,
              model: modelRef.current,
            });
          });
        }
        return prev;
      });

      return true;
    },
    [sessionId, setMessages],
  );

  const send = useCallback(
    async (content: string): Promise<boolean> => {
      const trimmed = content.trim();
      if (!trimmed || !sessionId || isStreaming) {
        return false;
      }

      isFirstExchangeRef.current = messages.length === 0;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: trimmed,
        createdAt: Date.now(),
      };
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
      };

      const toSend = [...messages, userMsg];
      setMessages([...toSend, assistantMsg]);
      setError(null);
      setIsStreaming(true);

      const previous = messages;
      const ok = await runStream(toSend, assistantMsg.id, previous);
      setIsStreaming(false);

      if (!ok) {
        isFirstExchangeRef.current = false;
        return false;
      }

      return true;
    },
    [isStreaming, messages, sessionId, setMessages, runStream],
  );

  return {
    messages,
    isStreaming,
    error,
    send,
    cancel,
    clearError,
  };
}
