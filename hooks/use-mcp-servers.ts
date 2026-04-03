"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  mcpServerRowToDomain,
  type McpServerRow,
} from "@/lib/supabase-mappers";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type {
  McpHttpServer,
  McpServerConfig,
  McpStdioServer,
  NewMcpServer,
} from "@/lib/types";

function configToUpdatePayload(s: McpServerConfig): Record<string, unknown> {
  if (s.transport === "streamable-http") {
    return {
      name: s.name,
      enabled: s.enabled,
      transport: "streamable-http",
      url: s.url,
      headers: s.headers ?? {},
      command: null,
      args: null,
      env: null,
    };
  }
  return {
    name: s.name,
    enabled: s.enabled,
    transport: "stdio",
    url: null,
    headers: null,
    command: s.command,
    args: s.args,
    env: s.env ?? {},
  };
}

export function useMcpServers() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("mcp_servers")
        .select("*")
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        console.error(error);
        return;
      }
      setServers((data ?? []).map((r) => mcpServerRowToDomain(r as McpServerRow)));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addServer = useCallback((data: NewMcpServer) => {
    const supabase = getSupabaseBrowserClient();
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    if (data.transport === "streamable-http") {
      const server: McpHttpServer = {
        ...data,
        id,
        createdAt,
        headers: data.headers ?? {},
      };
      void (async () => {
        const { error } = await supabase.from("mcp_servers").insert({
          id,
          name: server.name,
          enabled: server.enabled,
          transport: "streamable-http",
          url: server.url,
          headers: server.headers,
          command: null,
          args: null,
          env: null,
          created_at: createdAt,
        });
        if (error) {
          console.error(error);
          return;
        }
        setServers((prev) => [...prev, server]);
      })();
    } else {
      const server: McpStdioServer = {
        ...data,
        id,
        createdAt,
        env: data.env ?? {},
      };
      void (async () => {
        const { error } = await supabase.from("mcp_servers").insert({
          id,
          name: server.name,
          enabled: server.enabled,
          transport: "stdio",
          url: null,
          headers: null,
          command: server.command,
          args: server.args,
          env: server.env,
          created_at: createdAt,
        });
        if (error) {
          console.error(error);
          return;
        }
        setServers((prev) => [...prev, server]);
      })();
    }
  }, []);

  const updateServer = useCallback((server: McpServerConfig) => {
    const supabase = getSupabaseBrowserClient();
    void (async () => {
      const { error } = await supabase
        .from("mcp_servers")
        .update(configToUpdatePayload(server))
        .eq("id", server.id);
      if (error) {
        console.error(error);
        return;
      }
      setServers((prev) => prev.map((s) => (s.id === server.id ? server : s)));
    })();
  }, []);

  const removeServer = useCallback((id: string) => {
    const supabase = getSupabaseBrowserClient();
    void (async () => {
      const { error } = await supabase.from("mcp_servers").delete().eq("id", id);
      if (error) {
        console.error(error);
        return;
      }
      setServers((prev) => prev.filter((s) => s.id !== id));
    })();
  }, []);

  const toggleServer = useCallback((id: string, enabled: boolean) => {
    const supabase = getSupabaseBrowserClient();
    void (async () => {
      const { error } = await supabase
        .from("mcp_servers")
        .update({ enabled })
        .eq("id", id);
      if (error) {
        console.error(error);
        return;
      }
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, enabled } : s)),
      );
    })();
  }, []);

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
