"use client";

import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ChatSession } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ChatSidebarProps {
  sessions: ChatSession[];
  activeId: string;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChatSidebar({
  sessions,
  activeId,
  onSelect,
  onNewChat,
  onDelete,
  onRename,
  open,
  onOpenChange,
}: ChatSidebarProps) {
  const close = () => onOpenChange(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const startEdit = (s: ChatSession) => {
    setEditingId(s.id);
    setDraftTitle(s.title);
  };

  const commitRename = (id: string) => {
    const next = draftTitle.trim() || "새 채팅";
    onRename(id, next);
    setEditingId(null);
  };

  return (
    <>
      <aside
        className={cn(
          "bg-background border-border flex h-dvh w-64 shrink-0 flex-col border-r md:h-full",
          "fixed inset-y-0 left-0 z-40 w-[min(100vw,16rem)] transition-transform md:static md:z-auto md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
        aria-label="채팅 세션 목록"
      >
        <div className="flex items-center justify-between border-b border-border p-3 md:hidden">
          <span className="text-sm font-medium">대화</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={close}
            aria-label="목록 닫기"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="p-2">
          <Button
            type="button"
            variant="secondary"
            className="w-full justify-start gap-2"
            onClick={() => {
              onNewChat();
              close();
            }}
          >
            <Plus className="size-4 shrink-0" />
            새 채팅
          </Button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-2" role="navigation">
          <ul className="flex flex-col gap-1">
            {sessions.map((s) => {
              const isActive = s.id === activeId;
              const isEditing = editingId === s.id;
              return (
                <li key={s.id} className="flex items-stretch gap-1">
                  <div
                    className={cn(
                      "min-w-0 flex-1 rounded-lg px-2 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-muted",
                    )}
                  >
                    {isEditing ? (
                      <Input
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onBlur={() => commitRename(s.id)}
                        autoFocus
                        className="h-8 text-sm"
                        aria-label="채팅방 제목 편집"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitRename(s.id);
                          }
                          if (e.key === "Escape") {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className="w-full text-left"
                        onClick={() => {
                          onSelect(s.id);
                          close();
                        }}
                      >
                        <span
                          className="line-clamp-2 cursor-text font-medium"
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            startEdit(s);
                          }}
                        >
                          {s.title}
                        </span>
                        <span className="text-muted-foreground mt-0.5 block text-xs">
                          {new Date(s.updatedAt).toLocaleString("ko-KR", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </button>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0 self-center"
                    onClick={() => onDelete(s.id)}
                    aria-label={`${s.title} 삭제`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          aria-label="목록 닫기"
          onClick={close}
        />
      )}
    </>
  );
}
