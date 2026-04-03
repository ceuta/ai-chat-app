"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type {
  McpCapabilities,
  McpConnectionStatus,
  McpServerConfig,
  McpServerStatus,
} from "@/lib/types";

export interface McpConnectionUiState {
  status: McpConnectionStatus;
  error?: string;
  capabilities?: McpCapabilities;
  /** Last error when listing tools/prompts/resources failed (retry via refresh). */
  capabilitiesFetchError?: string;
}

function isAppErrorPayload(
  v: unknown,
): v is { error: { code: string; message: string } } {
  return (
    typeof v === "object" &&
    v !== null &&
    "error" in v &&
    typeof (v as { error?: unknown }).error === "object" &&
    (v as { error: { message?: unknown } }).error !== null &&
    typeof (v as { error: { message?: unknown } }).error.message === "string"
  );
}

export function useMcpConnections(servers: McpServerConfig[]) {
  const serverIds = useMemo(() => servers.map((s) => s.id), [servers]);

  const [byId, setById] = useState<Record<string, McpConnectionUiState>>({});
  const [capabilitiesLoadingById, setCapabilitiesLoadingById] = useState<
    Record<string, boolean>
  >({});

  const fetchCapabilities = useCallback(async (serverId: string) => {
    setCapabilitiesLoadingById((p) => ({ ...p, [serverId]: true }));
    setById((prev) => ({
      ...prev,
      [serverId]: {
        ...prev[serverId],
        capabilitiesFetchError: undefined,
      },
    }));
    try {
      const res = await fetch(
        `/api/mcp/servers/${encodeURIComponent(serverId)}/capabilities`,
      );
      const raw: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        let message = "기능 목록을 불러오지 못했습니다.";
        if (isAppErrorPayload(raw)) {
          message = raw.error.message;
        }
        setById((prev) => ({
          ...prev,
          [serverId]: {
            ...prev[serverId],
            capabilitiesFetchError: message,
          },
        }));
        return;
      }
      const caps = raw as McpCapabilities;
      setById((prev) => ({
        ...prev,
        [serverId]: {
          ...prev[serverId],
          capabilities: caps,
          capabilitiesFetchError: undefined,
        },
      }));
    } catch {
      setById((prev) => ({
        ...prev,
        [serverId]: {
          ...prev[serverId],
          capabilitiesFetchError:
            "네트워크 오류로 기능 목록을 불러오지 못했습니다.",
        },
      }));
    } finally {
      setCapabilitiesLoadingById((p) => ({ ...p, [serverId]: false }));
    }
  }, []);

  const refreshStatuses = useCallback(async () => {
    if (serverIds.length === 0) {
      setById({});
      return;
    }
    const q = `?ids=${encodeURIComponent(serverIds.join(","))}`;
    try {
      const res = await fetch(`/api/mcp/status${q}`);
      if (!res.ok) return;
      const data = (await res.json()) as { statuses: McpServerStatus[] };
      const needCaps: string[] = [];
      setById((prev) => {
        const next = { ...prev };
        for (const s of data.statuses) {
          const existing = next[s.serverId];
          if (s.status !== "connected") {
            next[s.serverId] = {
              ...existing,
              status: s.status,
              error: s.error,
              capabilities: undefined,
              capabilitiesFetchError: undefined,
            };
          } else {
            const merged: McpConnectionUiState = {
              ...existing,
              status: s.status,
              error: s.error,
            };
            next[s.serverId] = merged;
            if (!merged.capabilities) {
              needCaps.push(s.serverId);
            }
          }
        }
        return next;
      });
      for (const id of needCaps) {
        void fetchCapabilities(id);
      }
    } catch {
      // 네트워크 오류 시 기존 상태 유지
    }
  }, [serverIds, fetchCapabilities]);

  useEffect(() => {
    void refreshStatuses();
  }, [refreshStatuses]);

  /** 주기적으로 서버 측 연결 상태와 동기화 (다른 탭/프로세스에서의 변경 포함) */
  useEffect(() => {
    if (serverIds.length === 0) return;
    const t = setInterval(() => void refreshStatuses(), 5000);
    return () => clearInterval(t);
  }, [serverIds.length, refreshStatuses]);

  const connectServer = useCallback(
    async (config: McpServerConfig) => {
      setById((prev) => ({
        ...prev,
        [config.id]: {
          ...prev[config.id],
          status: "connecting",
          error: undefined,
        },
      }));

      try {
        const res = await fetch("/api/mcp/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        });

        const raw: unknown = await res.json();

        if (!res.ok) {
          let message = "연결에 실패했습니다.";
          if (isAppErrorPayload(raw)) {
            message = raw.error.message;
          } else if (
            typeof raw === "object" &&
            raw !== null &&
            "error" in raw &&
            typeof (raw as { error?: unknown }).error === "string"
          ) {
            message = (raw as { error: string }).error;
          }
          setById((prev) => ({
            ...prev,
            [config.id]: {
              ...prev[config.id],
              status: "error",
              error: message,
            },
          }));
          return;
        }

        const data = raw as { status: McpConnectionStatus; error?: string };

        setById((prev) => ({
          ...prev,
          [config.id]: {
            ...prev[config.id],
            status: data.status,
            error: data.error,
          },
        }));

        if (data.status === "connected") {
          await fetchCapabilities(config.id);
        }
      } catch {
        setById((prev) => ({
          ...prev,
          [config.id]: {
            ...prev[config.id],
            status: "error",
            error: "연결 요청에 실패했습니다.",
          },
        }));
      }
    },
    [fetchCapabilities],
  );

  const disconnectServer = useCallback(
    async (serverId: string) => {
      try {
        await fetch("/api/mcp/disconnect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serverId }),
        });
      } catch {
        // ignore
      }
      setById((prev) => ({
        ...prev,
        [serverId]: {
          status: "disconnected",
          capabilities: undefined,
          capabilitiesFetchError: undefined,
        },
      }));
      await refreshStatuses();
    },
    [refreshStatuses],
  );

  const refreshCapabilities = useCallback(
    async (serverId: string) => {
      await fetchCapabilities(serverId);
    },
    [fetchCapabilities],
  );

  return {
    connectionById: byId,
    capabilitiesLoadingById,
    refreshStatuses,
    connectServer,
    disconnectServer,
    refreshCapabilities,
  };
}
