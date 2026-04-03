"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Menu, Server, X } from "lucide-react";

import { ChatInput } from "@/components/chat/ChatInput";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { ChatSidebar } from "@/components/layout/ChatSidebar";
import { ProfileSettings } from "@/components/layout/ProfileSettings";
import { ThemeSelector } from "@/components/layout/ThemeSelector";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { GEMINI_MODEL_STORAGE_KEY } from "@/lib/storage";
import {
  DEFAULT_GEMINI_MODEL_ID,
  GEMINI_MODELS,
  isGeminiModelId,
  type GeminiModelId,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { useChat, type StreamCompletePayload } from "@/hooks/use-chat";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { useMcpConnections } from "@/hooks/use-mcp-connections";
import { useMcpServers } from "@/hooks/use-mcp-servers";
import { useProfiles } from "@/hooks/use-profiles";
import { useLocalStorage } from "@/hooks/use-local-storage";

export default function Home() {
  const {
    sessions,
    activeId,
    setActiveId,
    createSession,
    deleteSession,
    updateSession,
  } = useChatSessions();

  const { user: userProfile, ai: aiProfile, setUser, setAi } =
    useProfiles();

  const { servers: mcpServers } = useMcpServers();
  const sortedMcpServers = useMemo(
    () => [...mcpServers].sort((a, b) => b.createdAt - a.createdAt),
    [mcpServers],
  );
  const { connectionById: mcpConnectionById } =
    useMcpConnections(sortedMcpServers);

  const mcpServerIds = useMemo(
    () =>
      mcpServers
        .filter(
          (s) =>
            s.enabled && mcpConnectionById[s.id]?.status === "connected",
        )
        .map((s) => s.id),
    [mcpServers, mcpConnectionById],
  );

  const [mcpToolsEnabled, setMcpToolsEnabled] = useState(true);

  const [storedModel, setStoredModel] = useLocalStorage<string>(
    GEMINI_MODEL_STORAGE_KEY,
    DEFAULT_GEMINI_MODEL_ID,
  );
  const selectedModel: GeminiModelId = isGeminiModelId(storedModel)
    ? storedModel
    : DEFAULT_GEMINI_MODEL_ID;

  useEffect(() => {
    if (!isGeminiModelId(storedModel)) {
      setStoredModel(DEFAULT_GEMINI_MODEL_ID);
    }
  }, [storedModel, setStoredModel]);

  const effectiveMcpServerIds = useMemo(
    () => (mcpToolsEnabled ? mcpServerIds : []),
    [mcpToolsEnabled, mcpServerIds],
  );

  const mcpServerNames = useMemo(() => {
    const o: Record<string, string> = {};
    for (const s of mcpServers) {
      o[s.id] = s.name;
    }
    return o;
  }, [mcpServers]);

  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.updatedAt - a.updatedAt),
    [sessions],
  );

  const onStreamComplete = useCallback(
    async (payload: StreamCompletePayload) => {
      updateSession(payload.sessionId, { updatedAt: Date.now() });

      if (!payload.isFirstExchange) return;

      try {
        const res = await fetch("/api/chat/title", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: payload.messages,
            model: payload.model,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { title?: string };
        if (typeof data.title === "string" && data.title.trim()) {
          updateSession(payload.sessionId, {
            title: data.title.trim(),
            updatedAt: Date.now(),
          });
        }
      } catch {
        // 네트워크 오류 시 제목은 기본값 유지
      }
    },
    [updateSession],
  );

  const chatOptions = useMemo(
    () => ({
      aiName: aiProfile.name,
      onStreamComplete,
      mcpServerIds: effectiveMcpServerIds,
      mcpServerNames,
      model: selectedModel,
    }),
    [
      aiProfile.name,
      onStreamComplete,
      effectiveMcpServerIds,
      mcpServerNames,
      selectedModel,
    ],
  );

  const { messages, isStreaming, error, send, cancel, clearError } = useChat(
    activeId,
    chatOptions,
  );

  const onRename = useCallback(
    (id: string, title: string) => {
      updateSession(id, { title, updatedAt: Date.now() });
    },
    [updateSession],
  );

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming, activeId]);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <ChatSidebar
        sessions={sortedSessions}
        activeId={activeId}
        onSelect={setActiveId}
        onNewChat={createSession}
        onDelete={deleteSession}
        onRename={onRename}
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 flex-col gap-3 border-b border-border px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex items-start gap-2 sm:items-center">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="채팅 목록 열기"
            >
              <Menu className="size-4" />
            </Button>
            <div>
              <h1 className="text-lg font-semibold text-foreground">AI 채팅</h1>
              <p className="text-muted-foreground text-xs">
                Gemini ·{" "}
                {GEMINI_MODELS.find((m) => m.id === selectedModel)?.label ??
                  selectedModel}{" "}
                · 이 브라우저에 저장
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/settings/mcp"
              className={cn(
                buttonVariants({ variant: "outline", size: "icon-sm" }),
              )}
              aria-label="MCP 서버 설정"
            >
              <Server className="size-4" />
            </Link>
            <ProfileSettings
              user={userProfile}
              ai={aiProfile}
              onSaveUser={setUser}
              onSaveAi={setAi}
            />
            <ThemeSelector />
          </div>
        </header>

        <div
          role="log"
          aria-live="polite"
          aria-label="채팅 메시지"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {messages.length === 0 && (
              <p className="text-muted-foreground text-center text-sm">
                메시지를 보내고 대화를 시작하세요. 기록은 이 브라우저에만 저장됩니다.
              </p>
            )}
            {messages.map((msg, i) => (
              <MessageBubble
                key={msg.id}
                role={msg.role}
                content={msg.content}
                isStreaming={
                  isStreaming &&
                  msg.role === "assistant" &&
                  i === messages.length - 1
                }
                displayName={
                  msg.role === "user" ? userProfile.name : aiProfile.name
                }
                avatarUrl={
                  msg.role === "user"
                    ? userProfile.avatarUrl
                    : aiProfile.avatarUrl
                }
                toolCalls={
                  msg.role === "assistant" ? msg.toolCalls : undefined
                }
              />
            ))}
            <div ref={bottomRef} />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive shrink-0 border-t px-4 py-3"
          >
            <div className="mx-auto flex max-w-3xl gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-destructive/40 font-mono text-xs text-destructive"
                  >
                    {error.code}
                  </Badge>
                </div>
                <p className="text-destructive text-sm font-medium">
                  {error.message}
                </p>
                {error.detail ? (
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {error.detail}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:bg-destructive/15 shrink-0"
                onClick={clearError}
                aria-label="오류 알림 닫기"
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>
        )}

        <div className="mx-auto w-full max-w-3xl shrink-0 space-y-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <Label
                htmlFor="gemini-model-select"
                className="text-muted-foreground shrink-0 text-xs font-medium"
              >
                모델
              </Label>
              <Select
                value={selectedModel}
                onValueChange={(v) => {
                  if (v && isGeminiModelId(v)) {
                    setStoredModel(v);
                  }
                }}
                disabled={isStreaming}
              >
                <SelectTrigger
                  id="gemini-model-select"
                  size="sm"
                  className="min-w-[11rem]"
                  aria-label="호출할 Gemini 모델 선택"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GEMINI_MODELS.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="mcp-tools-toggle"
                checked={mcpToolsEnabled}
                onCheckedChange={setMcpToolsEnabled}
                disabled={mcpServerIds.length === 0}
                aria-label="채팅에서 MCP 도구 사용"
              />
              <Label
                htmlFor="mcp-tools-toggle"
                className="text-foreground cursor-pointer text-sm font-medium"
              >
                MCP 도구
              </Label>
              <Badge variant="secondary" className="text-xs font-normal">
                {mcpServerIds.length === 0
                  ? "연결 없음"
                  : mcpToolsEnabled
                    ? `${mcpServerIds.length}개 사용`
                    : "끔"}
              </Badge>
            </div>
          </div>
          <ChatInput
            onSend={send}
            onCancel={cancel}
            isStreaming={isStreaming}
          />
        </div>
      </div>
    </div>
  );
}
