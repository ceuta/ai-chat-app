"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ArrowLeft, Plus, RefreshCw } from "lucide-react";

import { McpInspectorDialog } from "@/components/mcp/McpInspectorDialog";
import { McpServerForm } from "@/components/mcp/McpServerForm";
import { McpServerList } from "@/components/mcp/McpServerList";
import { Button } from "@/components/ui/button";
import { useMcpConnections } from "@/hooks/use-mcp-connections";
import { useMcpServers } from "@/hooks/use-mcp-servers";
import type { McpServerConfig } from "@/lib/types";

export default function McpSettingsPage() {
  const { servers, addServer, updateServer, removeServer, toggleServer } =
    useMcpServers();

  const sorted = useMemo(
    () => [...servers].sort((a, b) => b.createdAt - a.createdAt),
    [servers],
  );

  const {
    connectionById,
    capabilitiesLoadingById,
    refreshStatuses,
    connectServer,
    disconnectServer,
    refreshCapabilities,
  } = useMcpConnections(sorted);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<McpServerConfig | null>(null);
  const [formInstanceKey, setFormInstanceKey] = useState(0);
  const [inspectorServer, setInspectorServer] = useState<McpServerConfig | null>(
    null,
  );

  const openCreate = () => {
    setEditing(null);
    setFormInstanceKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEdit = (server: McpServerConfig) => {
    setEditing(server);
    setFormInstanceKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleDelete = useCallback(
    async (id: string) => {
      await disconnectServer(id);
      removeServer(id);
    },
    [disconnectServer, removeServer],
  );

  const handleToggle = useCallback(
    async (id: string, enabled: boolean) => {
      if (!enabled) {
        await disconnectServer(id);
      }
      toggleServer(id, enabled);
    },
    [disconnectServer, toggleServer],
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="shrink-0 border-b border-border px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-2 text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden />
            채팅으로 돌아가기
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">
                MCP 서버
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Streamable HTTP 또는 stdio로 서버에 연결하고, 도구·프롬프트·리소스를
                확인합니다. 설정은 이 브라우저에만 저장됩니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void refreshStatuses()}
                className="gap-1.5"
                aria-label="연결 상태 새로고침"
              >
                <RefreshCw className="size-4" aria-hidden />
                상태 새로고침
              </Button>
              <Button
                type="button"
                onClick={openCreate}
                className="gap-1.5"
                aria-label="MCP 서버 추가"
              >
                <Plus className="size-4" aria-hidden />
                서버 추가
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-2xl">
          <McpServerList
            servers={sorted}
            connectionById={connectionById}
            capabilitiesLoadingById={capabilitiesLoadingById}
            onEdit={openEdit}
            onDelete={handleDelete}
            onToggle={handleToggle}
            onConnect={(s) => void connectServer(s)}
            onDisconnect={(id) => void disconnectServer(id)}
            onRefreshCapabilities={(id) => void refreshCapabilities(id)}
            onInspect={(s) => setInspectorServer(s)}
          />
        </div>
      </main>

      <McpServerForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        editing={editing}
        formInstanceKey={formInstanceKey}
        onCreate={addServer}
        onUpdate={updateServer}
      />

      <McpInspectorDialog
        open={inspectorServer !== null}
        onOpenChange={(open) => {
          if (!open) setInspectorServer(null);
        }}
        server={inspectorServer}
        capabilities={
          inspectorServer
            ? connectionById[inspectorServer.id]?.capabilities
            : undefined
        }
        capabilitiesLoading={
          inspectorServer
            ? capabilitiesLoadingById[inspectorServer.id] ?? false
            : false
        }
        onRefreshCapabilities={() => {
          if (inspectorServer) {
            void refreshCapabilities(inspectorServer.id);
          }
        }}
      />
    </div>
  );
}
