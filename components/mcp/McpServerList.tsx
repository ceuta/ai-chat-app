"use client";

import {
  FlaskConical,
  Pencil,
  PlugZap,
  ServerOff,
  Trash2,
  Unplug,
} from "lucide-react";

import { McpCapabilitiesPanel } from "@/components/mcp/McpCapabilitiesPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { McpConnectionUiState } from "@/hooks/use-mcp-connections";
import type { McpConnectionStatus, McpServerConfig } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface McpServerListProps {
  servers: McpServerConfig[];
  connectionById: Record<string, McpConnectionUiState | undefined>;
  capabilitiesLoadingById: Record<string, boolean | undefined>;
  onEdit: (server: McpServerConfig) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onConnect: (server: McpServerConfig) => void;
  onDisconnect: (id: string) => void;
  onRefreshCapabilities: (id: string) => void;
  onInspect?: (server: McpServerConfig) => void;
}

function transportLabel(server: McpServerConfig): string {
  return server.transport === "streamable-http"
    ? "Streamable HTTP"
    : "stdio";
}

function transportBadgeVariant(
  server: McpServerConfig,
): "default" | "secondary" {
  return server.transport === "streamable-http" ? "default" : "secondary";
}

function statusLabel(status: McpConnectionStatus): string {
  switch (status) {
    case "connected":
      return "연결됨";
    case "connecting":
      return "연결 중…";
    case "error":
      return "오류";
    default:
      return "연결 안 됨";
  }
}

function connectionBadgeClass(status: McpConnectionStatus): string {
  switch (status) {
    case "connected":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300";
    case "connecting":
      return "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200";
    case "error":
      return "border-destructive/40 bg-destructive/10 text-destructive";
    default:
      return "border-border text-muted-foreground";
  }
}

function ServerSummary({ server }: { server: McpServerConfig }) {
  if (server.transport === "streamable-http") {
    return (
      <p className="truncate font-mono text-xs" title={server.url}>
        {server.url}
      </p>
    );
  }
  return (
    <p className="truncate font-mono text-xs" title={server.command}>
      {server.command}
      {server.args.length > 0 ? ` ${server.args.join(" ")}` : ""}
    </p>
  );
}

export function McpServerList({
  servers,
  connectionById,
  capabilitiesLoadingById,
  onEdit,
  onDelete,
  onToggle,
  onConnect,
  onDisconnect,
  onRefreshCapabilities,
  onInspect,
}: McpServerListProps) {
  if (servers.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center"
        role="status"
      >
        <ServerOff className="text-muted-foreground size-10" aria-hidden />
        <p className="text-muted-foreground text-sm">
          등록된 MCP 서버가 없습니다. &quot;서버 추가&quot;로 설정을
          추가하세요.
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="MCP 서버 목록">
      {servers.map((server) => {
        const conn = connectionById[server.id];
        const status: McpConnectionStatus = conn?.status ?? "disconnected";
        const capLoading = capabilitiesLoadingById[server.id] ?? false;

        return (
          <li key={server.id}>
            <Card size="sm">
              <CardHeader className="border-b border-border pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <CardTitle className="truncate text-base">
                      {server.name}
                    </CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-2">
                      <Badge variant={transportBadgeVariant(server)}>
                        {transportLabel(server)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(connectionBadgeClass(status))}
                      >
                        {statusLabel(status)}
                      </Badge>
                      {!server.enabled && (
                        <span className="text-muted-foreground text-xs">
                          비활성
                        </span>
                      )}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    {status === "connected" ? (
                      <>
                        {onInspect && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-1"
                            onClick={() => onInspect(server)}
                            aria-label={`${server.name} Inspector`}
                          >
                            <FlaskConical className="size-4" aria-hidden />
                            Inspector
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="gap-1"
                          onClick={() => void onDisconnect(server.id)}
                          aria-label={`${server.name} 연결 해제`}
                        >
                          <Unplug className="size-4" aria-hidden />
                          연결 해제
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="gap-1"
                        disabled={
                          !server.enabled ||
                          status === "connecting"
                        }
                        onClick={() => void onConnect(server)}
                        aria-label={`${server.name} 연결`}
                      >
                        <PlugZap className="size-4" aria-hidden />
                        연결
                      </Button>
                    )}
                    <Switch
                      checked={server.enabled}
                      onCheckedChange={(checked) =>
                        onToggle(server.id, checked)
                      }
                      aria-label={`${server.name} 사용 여부`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => onEdit(server)}
                      aria-label={`${server.name} 수정`}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={() => onDelete(server.id)}
                      aria-label={`${server.name} 삭제`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 pt-3 pb-4">
                <ServerSummary server={server} />
                {server.transport === "streamable-http" ? (
                  <p className="text-muted-foreground text-xs">
                    헤더 {Object.keys(server.headers ?? {}).length}개
                  </p>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    인자 {server.args.length}개 · 환경 변수{" "}
                    {Object.keys(server.env ?? {}).length}개
                  </p>
                )}
                {status === "error" && conn?.error && (
                  <p className="text-destructive text-xs" role="alert">
                    {conn.error}
                  </p>
                )}
                {status === "connected" && (
                  <McpCapabilitiesPanel
                    serverName={server.name}
                    capabilities={conn?.capabilities}
                    loading={capLoading}
                    isConnected
                    capabilitiesFetchError={conn?.capabilitiesFetchError}
                    onRefresh={() => void onRefreshCapabilities(server.id)}
                  />
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
