"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type {
  McpCapabilities,
  McpPromptResult,
  McpResourceReadResult,
  McpServerConfig,
  McpToolCallResult,
} from "@/lib/types";

function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function getSchemaFields(schema?: Record<string, unknown>): {
  keys: string[];
  required: Set<string>;
} {
  if (!schema || typeof schema !== "object") {
    return { keys: [], required: new Set() };
  }
  const props = schema.properties;
  if (!props || typeof props !== "object" || props === null) {
    return { keys: [], required: new Set() };
  }
  const keys = Object.keys(props as Record<string, unknown>);
  const req = schema.required;
  const required =
    Array.isArray(req) && req.every((x) => typeof x === "string")
      ? new Set(req as string[])
      : new Set<string>();
  return { keys, required };
}

function parseFormArgs(raw: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const t = v.trim();
    if (!t) continue;
    try {
      out[k] = JSON.parse(t) as unknown;
    } catch {
      out[k] = t;
    }
  }
  return out;
}

export interface McpInspectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  server: McpServerConfig | null;
  capabilities?: McpCapabilities;
  capabilitiesLoading?: boolean;
  onRefreshCapabilities: () => void;
}

export function McpInspectorDialog({
  open,
  onOpenChange,
  server,
  capabilities,
  capabilitiesLoading,
  onRefreshCapabilities,
}: McpInspectorDialogProps) {
  const serverId = server?.id ?? "";

  const [toolName, setToolName] = useState("");
  const [toolArgValues, setToolArgValues] = useState<Record<string, string>>(
    {},
  );
  const [toolResult, setToolResult] = useState<McpToolCallResult | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);
  const [toolBusy, setToolBusy] = useState(false);

  const [promptName, setPromptName] = useState("");
  const [promptArgValues, setPromptArgValues] = useState<Record<string, string>>(
    {},
  );
  const [promptResult, setPromptResult] = useState<McpPromptResult | null>(
    null,
  );
  const [promptError, setPromptError] = useState<string | null>(null);
  const [promptBusy, setPromptBusy] = useState(false);

  const [resourceUri, setResourceUri] = useState("");
  const [resourceResult, setResourceResult] =
    useState<McpResourceReadResult | null>(null);
  const [resourceError, setResourceError] = useState<string | null>(null);
  const [resourceBusy, setResourceBusy] = useState(false);

  const selectedTool = useMemo(
    () => capabilities?.tools.find((t) => t.name === toolName),
    [capabilities?.tools, toolName],
  );

  const toolFields = useMemo(
    () => getSchemaFields(selectedTool?.inputSchema),
    [selectedTool?.inputSchema],
  );

  const selectedPrompt = useMemo(
    () => capabilities?.prompts.find((p) => p.name === promptName),
    [capabilities?.prompts, promptName],
  );

  useEffect(() => {
    if (!selectedTool) {
      setToolArgValues({});
      return;
    }
    const { keys } = getSchemaFields(selectedTool.inputSchema);
    setToolArgValues((prev) => {
      const next: Record<string, string> = {};
      for (const k of keys) {
        next[k] = prev[k] ?? "";
      }
      return next;
    });
  }, [selectedTool]);

  useEffect(() => {
    if (!selectedPrompt?.arguments?.length) {
      setPromptArgValues({});
      return;
    }
    setPromptArgValues((prev) => {
      const next: Record<string, string> = {};
      for (const a of selectedPrompt.arguments ?? []) {
        next[a.name] = prev[a.name] ?? "";
      }
      return next;
    });
  }, [selectedPrompt]);

  const resetOutputs = useCallback(() => {
    setToolResult(null);
    setToolError(null);
    setPromptResult(null);
    setPromptError(null);
    setResourceResult(null);
    setResourceError(null);
  }, []);

  useEffect(() => {
    if (!open) {
      setToolName("");
      setPromptName("");
      setResourceUri("");
      resetOutputs();
    }
  }, [open, resetOutputs]);

  const runTool = useCallback(async () => {
    if (!serverId || !toolName.trim()) return;
    setToolBusy(true);
    setToolError(null);
    setToolResult(null);
    try {
      const res = await fetch("/api/mcp/tools/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          toolName: toolName.trim(),
          args: parseFormArgs(toolArgValues),
        }),
      });
      const raw: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof raw === "object" &&
          raw !== null &&
          "error" in raw &&
          typeof (raw as { error?: { message?: string } }).error?.message ===
            "string"
            ? (raw as { error: { message: string } }).error.message
            : "도구 실행에 실패했습니다.";
        setToolError(msg);
        return;
      }
      setToolResult(raw as McpToolCallResult);
    } catch {
      setToolError("요청에 실패했습니다.");
    } finally {
      setToolBusy(false);
    }
  }, [serverId, toolName, toolArgValues]);

  const runPrompt = useCallback(async () => {
    if (!serverId || !promptName.trim()) return;
    setPromptBusy(true);
    setPromptError(null);
    setPromptResult(null);
    try {
      const res = await fetch("/api/mcp/prompts/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          name: promptName.trim(),
          args: parseFormArgs(promptArgValues),
        }),
      });
      const raw: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof raw === "object" &&
          raw !== null &&
          "error" in raw &&
          typeof (raw as { error?: { message?: string } }).error?.message ===
            "string"
            ? (raw as { error: { message: string } }).error.message
            : "프롬프트를 가져오지 못했습니다.";
        setPromptError(msg);
        return;
      }
      setPromptResult(raw as McpPromptResult);
    } catch {
      setPromptError("요청에 실패했습니다.");
    } finally {
      setPromptBusy(false);
    }
  }, [serverId, promptName, promptArgValues]);

  const runResource = useCallback(async () => {
    if (!serverId || !resourceUri.trim()) return;
    setResourceBusy(true);
    setResourceError(null);
    setResourceResult(null);
    try {
      const res = await fetch("/api/mcp/resources/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serverId,
          uri: resourceUri.trim(),
        }),
      });
      const raw: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof raw === "object" &&
          raw !== null &&
          "error" in raw &&
          typeof (raw as { error?: { message?: string } }).error?.message ===
            "string"
            ? (raw as { error: { message: string } }).error.message
            : "리소스를 읽지 못했습니다.";
        setResourceError(msg);
        return;
      }
      setResourceResult(raw as McpResourceReadResult);
    } catch {
      setResourceError("요청에 실패했습니다.");
    } finally {
      setResourceBusy(false);
    }
  }, [serverId, resourceUri]);

  const title = server ? `${server.name} — Inspector` : "MCP Inspector";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[min(90vh,720px)] overflow-y-auto sm:max-w-lg"
        showCloseButton
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            연결된 서버에서 도구·프롬프트·리소스를 호출해 결과를 확인합니다.
          </DialogDescription>
        </DialogHeader>

        {!capabilities && (
          <div className="space-y-2">
            <p className="text-muted-foreground text-sm">
              {capabilitiesLoading
                ? "기능 목록을 불러오는 중…"
                : "기능 목록이 없습니다. 목록을 불러온 뒤 다시 시도하세요."}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={capabilitiesLoading}
              onClick={() => void onRefreshCapabilities()}
            >
              기능 목록 새로고침
            </Button>
          </div>
        )}

        {capabilities && (
          <Tabs defaultValue="tools" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="tools">도구</TabsTrigger>
              <TabsTrigger value="prompts">프롬프트</TabsTrigger>
              <TabsTrigger value="resources">리소스</TabsTrigger>
            </TabsList>

            <TabsContent value="tools" className="mt-3 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="inspector-tool">도구 선택</Label>
                <Select
                  value={toolName}
                  onValueChange={(v) => {
                    setToolName(v ?? "");
                    setToolResult(null);
                    setToolError(null);
                  }}
                >
                  <SelectTrigger id="inspector-tool" className="w-full">
                    <SelectValue placeholder="도구를 선택하세요" />
                  </SelectTrigger>
                  <SelectContent>
                    {capabilities.tools.map((t) => (
                      <SelectItem key={t.name} value={t.name}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {toolFields.keys.length > 0 && (
                <div className="space-y-2">
                  <span className="text-muted-foreground text-xs font-medium">
                    인자 (JSON 또는 문자열 — 빈 칸은 생략)
                  </span>
                  {toolFields.keys.map((key) => (
                    <div key={key} className="space-y-1">
                      <Label htmlFor={`tool-arg-${key}`} className="text-xs">
                        {key}
                        {toolFields.required.has(key) ? " (필수)" : ""}
                      </Label>
                      <Input
                        id={`tool-arg-${key}`}
                        value={toolArgValues[key] ?? ""}
                        onChange={(e) =>
                          setToolArgValues((p) => ({
                            ...p,
                            [key]: e.target.value,
                          }))
                        }
                        className="font-mono text-xs"
                        autoComplete="off"
                      />
                    </div>
                  ))}
                </div>
              )}

              <Button
                type="button"
                disabled={!toolName || toolBusy}
                onClick={() => void runTool()}
              >
                {toolBusy ? "실행 중…" : "도구 실행"}
              </Button>

              {toolError && (
                <p className="text-destructive text-sm" role="alert">
                  {toolError}
                </p>
              )}
              {toolResult && (
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">
                    결과 {toolResult.isError ? "(isError)" : ""}
                  </p>
                  <pre className="max-h-48 overflow-auto rounded border border-border bg-muted/30 p-2 text-[11px] leading-snug break-all whitespace-pre-wrap">
                    {formatJson(toolResult)}
                  </pre>
                </div>
              )}
            </TabsContent>

            <TabsContent value="prompts" className="mt-3 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="inspector-prompt">프롬프트 선택</Label>
                <Select
                  value={promptName}
                  onValueChange={(v) => {
                    setPromptName(v ?? "");
                    setPromptResult(null);
                    setPromptError(null);
                  }}
                >
                  <SelectTrigger id="inspector-prompt" className="w-full">
                    <SelectValue placeholder="프롬프트를 선택하세요" />
                  </SelectTrigger>
                  <SelectContent>
                    {capabilities.prompts.map((p) => (
                      <SelectItem key={p.name} value={p.name}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedPrompt?.arguments && selectedPrompt.arguments.length > 0 && (
                <div className="space-y-2">
                  {selectedPrompt.arguments.map((a) => (
                    <div key={a.name} className="space-y-1">
                      <Label
                        htmlFor={`prompt-arg-${a.name}`}
                        className="text-xs"
                      >
                        {a.name}
                        {a.required ? " (필수)" : ""}
                      </Label>
                      <Input
                        id={`prompt-arg-${a.name}`}
                        value={promptArgValues[a.name] ?? ""}
                        onChange={(e) =>
                          setPromptArgValues((p) => ({
                            ...p,
                            [a.name]: e.target.value,
                          }))
                        }
                        className="font-mono text-xs"
                        autoComplete="off"
                      />
                    </div>
                  ))}
                </div>
              )}

              <Button
                type="button"
                disabled={!promptName || promptBusy}
                onClick={() => void runPrompt()}
              >
                {promptBusy ? "요청 중…" : "프롬프트 가져오기"}
              </Button>

              {promptError && (
                <p className="text-destructive text-sm" role="alert">
                  {promptError}
                </p>
              )}
              {promptResult && (
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">
                    메시지
                  </p>
                  <pre className="max-h-48 overflow-auto rounded border border-border bg-muted/30 p-2 text-[11px] leading-snug break-all whitespace-pre-wrap">
                    {formatJson(promptResult.messages)}
                  </pre>
                </div>
              )}
            </TabsContent>

            <TabsContent value="resources" className="mt-3 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="inspector-resource">리소스 선택</Label>
                <Select
                  value={resourceUri}
                  onValueChange={(v) => {
                    setResourceUri(v ?? "");
                    setResourceResult(null);
                    setResourceError(null);
                  }}
                >
                  <SelectTrigger id="inspector-resource" className="w-full">
                    <SelectValue placeholder="리소스를 선택하세요" />
                  </SelectTrigger>
                  <SelectContent>
                    {capabilities.resources.map((r) => (
                      <SelectItem key={r.uri} value={r.uri}>
                        {r.name} — {r.uri}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="resource-uri-manual" className="text-xs">
                  URI 직접 입력
                </Label>
                <Textarea
                  id="resource-uri-manual"
                  value={resourceUri}
                  onChange={(e) => setResourceUri(e.target.value)}
                  className="min-h-[60px] font-mono text-xs"
                  placeholder="file://… 또는 등록된 URI"
                />
              </div>

              <Button
                type="button"
                disabled={!resourceUri.trim() || resourceBusy}
                onClick={() => void runResource()}
              >
                {resourceBusy ? "읽는 중…" : "리소스 읽기"}
              </Button>

              {resourceError && (
                <p className="text-destructive text-sm" role="alert">
                  {resourceError}
                </p>
              )}
              {resourceResult && (
                <div className="space-y-1">
                  <p className="text-muted-foreground text-xs font-medium">
                    내용
                  </p>
                  <pre className="max-h-48 overflow-auto rounded border border-border bg-muted/30 p-2 text-[11px] leading-snug break-all whitespace-pre-wrap">
                    {formatJson(resourceResult.contents)}
                  </pre>
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
