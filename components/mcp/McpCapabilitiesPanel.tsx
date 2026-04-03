"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import type { McpCapabilities } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface McpCapabilitiesPanelProps {
  serverName: string;
  capabilities?: McpCapabilities;
  loading?: boolean;
  /** When true and capabilities are missing, show load/retry UI instead of nothing. */
  isConnected?: boolean;
  capabilitiesFetchError?: string;
  onRefresh: () => void;
}

export function McpCapabilitiesPanel({
  serverName,
  capabilities,
  loading,
  isConnected,
  capabilitiesFetchError,
  onRefresh,
}: McpCapabilitiesPanelProps) {
  if (loading && !capabilities) {
    return (
      <p className="text-muted-foreground text-xs" role="status">
        도구·프롬프트·리소스 목록을 불러오는 중…
      </p>
    );
  }

  if (!capabilities) {
    if (isConnected) {
      return (
        <div className="mt-3 space-y-2" role="region" aria-label="기능 목록">
          {capabilitiesFetchError && (
            <p className="text-destructive text-xs" role="alert">
              {capabilitiesFetchError}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-1.5"
            disabled={loading}
            onClick={() => void onRefresh()}
            aria-label={`${serverName} 기능 목록 불러오기`}
          >
            <RefreshCw
              className={cn("size-3.5", loading && "animate-spin")}
              aria-hidden
            />
            기능 목록 불러오기
          </Button>
        </div>
      );
    }
    return null;
  }

  const { tools, prompts, resources } = capabilities;

  return (
    <div className="mt-3 space-y-3">
      {capabilitiesFetchError && (
        <p className="text-destructive text-xs" role="alert">
          {capabilitiesFetchError}
        </p>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs font-medium">
          {serverName} — 기능 목록
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={() => void onRefresh()}
          disabled={loading}
          aria-label={`${serverName} 기능 목록 새로고침`}
        >
          <RefreshCw
            className={cn("size-3.5", loading && "animate-spin")}
            aria-hidden
          />
          새로고침
        </Button>
      </div>

      <Tabs defaultValue="tools" className="w-full">
        <TabsList className="w-full max-w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="tools">도구 ({tools.length})</TabsTrigger>
          <TabsTrigger value="prompts">프롬프트 ({prompts.length})</TabsTrigger>
          <TabsTrigger value="resources">리소스 ({resources.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="tools" className="mt-2 space-y-2">
          {tools.length === 0 ? (
            <p className="text-muted-foreground text-xs">등록된 도구가 없습니다.</p>
          ) : (
            <ul className="max-h-48 space-y-2 overflow-y-auto" aria-label="MCP 도구 목록">
              {tools.map((t) => (
                <li
                  key={t.name}
                  className="rounded-md border border-border bg-muted/30 px-2 py-1.5"
                >
                  <p className="font-mono text-xs font-medium">{t.name}</p>
                  {t.description && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {t.description}
                    </p>
                  )}
                  {t.inputSchema && (
                    <pre className="text-muted-foreground mt-1 max-h-20 overflow-auto rounded border border-border/50 bg-background p-1 text-[10px] leading-snug">
                      {(() => {
                        const s = JSON.stringify(t.inputSchema);
                        return s.length > 400 ? `${s.slice(0, 400)}…` : s;
                      })()}
                    </pre>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="prompts" className="mt-2 space-y-2">
          {prompts.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              등록된 프롬프트가 없습니다.
            </p>
          ) : (
            <ul
              className="max-h-48 space-y-2 overflow-y-auto"
              aria-label="MCP 프롬프트 목록"
            >
              {prompts.map((p) => (
                <li
                  key={p.name}
                  className="rounded-md border border-border bg-muted/30 px-2 py-1.5"
                >
                  <p className="font-mono text-xs font-medium">{p.name}</p>
                  {p.description && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {p.description}
                    </p>
                  )}
                  {p.arguments && p.arguments.length > 0 && (
                    <ul className="text-muted-foreground mt-1 list-inside list-disc text-xs">
                      {p.arguments.map((a) => (
                        <li key={a.name}>
                          {a.name}
                          {a.required ? " (필수)" : ""}
                          {a.description ? ` — ${a.description}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="resources" className="mt-2 space-y-2">
          {resources.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              등록된 리소스가 없습니다.
            </p>
          ) : (
            <ul
              className="max-h-48 space-y-2 overflow-y-auto"
              aria-label="MCP 리소스 목록"
            >
              {resources.map((r) => (
                <li
                  key={r.uri}
                  className="rounded-md border border-border bg-muted/30 px-2 py-1.5"
                >
                  <p className="font-mono text-[11px] font-medium break-all">
                    {r.uri}
                  </p>
                  <p className="text-xs">{r.name}</p>
                  {r.description && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {r.description}
                    </p>
                  )}
                  {r.mimeType && (
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {r.mimeType}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
