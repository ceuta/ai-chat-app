"use client";

import { useCallback, useEffect, useState } from "react";

import type { ChatSession } from "@/lib/types";
import {
  chatSessionRowToDomain,
  type ChatSessionRow,
} from "@/lib/supabase-mappers";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useLocalStorage } from "./use-local-storage";

const ACTIVE_KEY = "chat-active-session";

const EMPTY_SESSIONS: ChatSession[] = [];

export function useChatSessions() {
  const [sessions, setSessions] = useState<ChatSession[]>(EMPTY_SESSIONS);
  const [activeId, setActiveId] = useLocalStorage<string>(ACTIVE_KEY, "");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("chat_sessions")
        .select("*")
        .order("updated_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        console.error(error);
        setHydrated(true);
        return;
      }
      let list = (data ?? []).map((r) =>
        chatSessionRowToDomain(r as ChatSessionRow),
      );
      if (list.length === 0) {
        const id = crypto.randomUUID();
        const now = Date.now();
        const { data: row, error: insErr } = await supabase
          .from("chat_sessions")
          .insert({
            id,
            title: "새 채팅",
            created_at: now,
            updated_at: now,
          })
          .select()
          .single();
        if (cancelled || insErr || !row) {
          setHydrated(true);
          return;
        }
        list = [chatSessionRowToDomain(row as ChatSessionRow)];
      }
      setSessions(list);
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || sessions.length === 0) return;
    if (!activeId || !sessions.some((s) => s.id === activeId)) {
      setActiveId(sessions[0].id);
    }
  }, [hydrated, sessions, activeId, setActiveId]);

  const createSession = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const id = crypto.randomUUID();
    const now = Date.now();
    const session: ChatSession = {
      id,
      title: "새 채팅",
      createdAt: now,
      updatedAt: now,
    };
    const { error } = await supabase.from("chat_sessions").insert({
      id,
      title: session.title,
      created_at: now,
      updated_at: now,
    });
    if (error) {
      console.error(error);
      return;
    }
    setSessions((prev) => [...prev, session]);
    setActiveId(id);
  }, [setActiveId]);

  const deleteSession = useCallback(
    async (id: string) => {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("chat_sessions")
        .delete()
        .eq("id", id);
      if (error) {
        console.error(error);
        return;
      }

      const { data: remaining, error: listErr } = await supabase
        .from("chat_sessions")
        .select("*")
        .order("updated_at", { ascending: false });
      if (listErr) {
        console.error(listErr);
        return;
      }

      if (!remaining || remaining.length === 0) {
        const newId = crypto.randomUUID();
        const now = Date.now();
        const { data: row, error: insErr } = await supabase
          .from("chat_sessions")
          .insert({
            id: newId,
            title: "새 채팅",
            created_at: now,
            updated_at: now,
          })
          .select()
          .single();
        if (insErr || !row) {
          console.error(insErr);
          return;
        }
        setSessions([chatSessionRowToDomain(row as ChatSessionRow)]);
        setActiveId(newId);
        return;
      }

      setSessions(
        remaining.map((r) => chatSessionRowToDomain(r as ChatSessionRow)),
      );
      setActiveId((aid) => (aid === id ? remaining[0].id : aid));
    },
    [setActiveId],
  );

  const updateSession = useCallback(
    async (
      id: string,
      patch: Partial<Pick<ChatSession, "title" | "updatedAt">>,
    ) => {
      const supabase = getSupabaseBrowserClient();
      const updatedAt = patch.updatedAt ?? Date.now();
      const { error } = await supabase
        .from("chat_sessions")
        .update({
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          updated_at: updatedAt,
        })
        .eq("id", id);
      if (error) {
        console.error(error);
        return;
      }
      setSessions((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, ...patch, updatedAt }
            : s,
        ),
      );
    },
    [],
  );

  return {
    sessions,
    activeId,
    setActiveId,
    createSession,
    deleteSession,
    updateSession,
  };
}
