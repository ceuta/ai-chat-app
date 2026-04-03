"use client";

import { useCallback, useEffect, useRef } from "react";

import type { ChatSession, Message } from "@/lib/types";
import {
  chatMessagesStorageKey,
  readStorage,
  removeStorage,
  writeStorage,
} from "@/lib/storage";
import { useLocalStorage } from "./use-local-storage";

const SESSIONS_KEY = "chat-sessions";
const ACTIVE_KEY = "chat-active-session";
const LEGACY_MESSAGES_KEY = "chat-messages";

const EMPTY_SESSIONS: ChatSession[] = [];

export function useChatSessions() {
  const [sessions, setSessions] = useLocalStorage<ChatSession[]>(
    SESSIONS_KEY,
    EMPTY_SESSIONS,
  );
  const [activeId, setActiveId] = useLocalStorage<string>(ACTIVE_KEY, "");

  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    let list = readStorage<ChatSession[]>(SESSIONS_KEY, []);
    const legacy = readStorage<Message[]>(LEGACY_MESSAGES_KEY, []);

    if (list.length === 0 && legacy.length > 0) {
      const id = crypto.randomUUID();
      list = [
        {
          id,
          title: "이전 대화",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];
      writeStorage(SESSIONS_KEY, list);
      writeStorage(chatMessagesStorageKey(id), legacy);
      removeStorage(LEGACY_MESSAGES_KEY);
      setSessions(list);
      setActiveId(id);
      return;
    }

    if (list.length === 0) {
      const id = crypto.randomUUID();
      list = [
        {
          id,
          title: "새 채팅",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];
      writeStorage(SESSIONS_KEY, list);
      setSessions(list);
      setActiveId(id);
      return;
    }

    const storedActive = readStorage<string>(ACTIVE_KEY, "");
    if (!storedActive || !list.some((s) => s.id === storedActive)) {
      setActiveId(list[0].id);
    }
  }, [setSessions, setActiveId]);

  const createSession = useCallback(() => {
    const id = crypto.randomUUID();
    const session: ChatSession = {
      id,
      title: "새 채팅",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setSessions((prev) => [...prev, session]);
    setActiveId(id);
  }, [setSessions, setActiveId]);

  const deleteSession = useCallback(
    (id: string) => {
      removeStorage(chatMessagesStorageKey(id));
      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (next.length === 0) {
          const newId = crypto.randomUUID();
          const session: ChatSession = {
            id: newId,
            title: "새 채팅",
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setActiveId(newId);
          return [session];
        }
        setActiveId((aid) => (aid === id ? next[0].id : aid));
        return next;
      });
    },
    [setSessions, setActiveId],
  );

  const updateSession = useCallback(
    (id: string, patch: Partial<Pick<ChatSession, "title" | "updatedAt">>) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: patch.updatedAt ?? Date.now() } : s,
        ),
      );
    },
    [setSessions],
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
