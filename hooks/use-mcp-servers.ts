"use client";

import { useCallback, useMemo } from "react";

import { useLocalStorage } from "@/hooks/use-local-storage";
import type {
  McpHttpServer,
  McpServerConfig,
  McpStdioServer,
  NewMcpServer,
} from "@/lib/types";

const MCP_SERVERS_KEY = "mcp-servers";

export function useMcpServers() {
  const [servers, setServers] = useLocalStorage<McpServerConfig[]>(
    MCP_SERVERS_KEY,
    [],
  );

  const addServer = useCallback(
    (data: NewMcpServer) => {
      const id = crypto.randomUUID();
      const createdAt = Date.now();
      if (data.transport === "streamable-http") {
        const server: McpHttpServer = {
          ...data,
          id,
          createdAt,
          headers: data.headers ?? {},
        };
        setServers((prev) => [...prev, server]);
      } else {
        const server: McpStdioServer = {
          ...data,
          id,
          createdAt,
          env: data.env ?? {},
        };
        setServers((prev) => [...prev, server]);
      }
    },
    [setServers],
  );

  const updateServer = useCallback(
    (server: McpServerConfig) => {
      setServers((prev) => prev.map((s) => (s.id === server.id ? server : s)));
    },
    [setServers],
  );

  const removeServer = useCallback(
    (id: string) => {
      setServers((prev) => prev.filter((s) => s.id !== id));
    },
    [setServers],
  );

  const toggleServer = useCallback(
    (id: string, enabled: boolean) => {
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, enabled } : s)),
      );
    },
    [setServers],
  );

  return useMemo(
    () => ({
      servers,
      addServer,
      updateServer,
      removeServer,
      toggleServer,
    }),
    [servers, addServer, updateServer, removeServer, toggleServer],
  );
}
