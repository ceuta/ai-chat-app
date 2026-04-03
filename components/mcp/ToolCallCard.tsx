"use client";

import type { FC } from "react";
import { Check, Loader2, Wrench, XCircle } from "lucide-react";

import type { ToolCallInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ToolCallCardProps {
  tool: ToolCallInfo;
}

function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export const ToolCallCard: FC<ToolCallCardProps> = ({ tool }) => {
  const statusClass =
    tool.status === "pending"
      ? "border-amber-500/40 bg-amber-500/10"
      : tool.status === "executing"
        ? "border-blue-500/40 bg-blue-500/10"
        : tool.status === "completed"
          ? "border-emerald-500/40 bg-emerald-500/10"
          : tool.status === "error"
            ? "border-destructive/40 bg-destructive/10"
            : "border-muted-foreground/30 bg-muted/40";

  const statusLabel =
    tool.status === "pending"
      ? "대기"
      : tool.status === "approved"
        ? "승인됨"
        : tool.status === "executing"
          ? "실행 중"
          : tool.status === "completed"
            ? "완료"
            : tool.status === "error"
              ? "오류"
              : "거부됨";

  return (
    <div
      className={cn(
        "w-full max-w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors duration-300",
        statusClass,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Wrench
            className="text-muted-foreground mt-0.5 size-4 shrink-0"
            aria-hidden
          />
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-xs font-semibold break-all">
              {tool.toolName}
            </p>
            <p className="text-muted-foreground text-xs">
              {tool.serverName || tool.serverId || "MCP"}
              <span className="mx-1.5 text-border">·</span>
              {statusLabel}
            </p>
          </div>
        </div>
        {tool.status === "executing" && (
          <Loader2
            className="text-muted-foreground size-4 shrink-0 animate-spin"
            aria-hidden
          />
        )}
        {tool.status === "completed" && (
          <Check
            className="text-emerald-600 dark:text-emerald-400 size-4 shrink-0"
            aria-hidden
          />
        )}
        {tool.status === "error" && (
          <XCircle
            className="text-destructive size-4 shrink-0"
            aria-hidden
          />
        )}
      </div>

      <details className="mt-2 border-t border-border/50 pt-2" open>
        <summary className="cursor-pointer text-muted-foreground text-xs font-medium">
          입력 인자
        </summary>
        <pre className="mt-1 max-h-32 overflow-auto rounded border border-border/50 bg-background/80 p-2 font-mono text-[10px] leading-snug break-all whitespace-pre-wrap">
          {formatJson(tool.args)}
        </pre>
      </details>

      {(tool.status === "completed" || tool.status === "error") && (
        <details className="mt-2 border-t border-border/50 pt-2">
          <summary className="cursor-pointer text-muted-foreground text-xs font-medium">
            {tool.status === "error" ? "오류" : "결과"}
          </summary>
          {tool.status === "error" && tool.error && (
            <p className="text-destructive mt-1 text-xs" role="alert">
              {tool.error}
            </p>
          )}
          {tool.status === "completed" && tool.result !== undefined && (
            <pre className="mt-1 max-h-48 overflow-auto rounded border border-border/50 bg-background/80 p-2 font-mono text-[10px] leading-snug break-all whitespace-pre-wrap">
              {formatJson(tool.result)}
            </pre>
          )}
        </details>
      )}
    </div>
  );
};
