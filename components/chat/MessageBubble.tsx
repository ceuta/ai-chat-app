import type { FC } from "react";

import { MarkdownContent } from "@/components/chat/MarkdownContent";
import { ToolCallCard } from "@/components/mcp/ToolCallCard";
import type { ToolCallInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  avatarUrl?: string;
  displayName?: string;
  toolCalls?: ToolCallInfo[];
}

function AvatarGlyph({
  avatarUrl,
  name,
  isUser,
}: {
  avatarUrl?: string;
  name: string;
  isUser: boolean;
}) {
  const initial = name.trim().slice(0, 1) || "?";
  const ring = isUser ? "ring-primary/30" : "ring-muted-foreground/20";

  if (avatarUrl) {
    return (
      <span
        className={cn(
          "relative size-8 shrink-0 overflow-hidden rounded-full ring-2",
          ring,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL from user */}
        <img
          src={avatarUrl}
          alt=""
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-2",
        isUser
          ? "bg-primary/15 text-primary ring-primary/30"
          : "bg-muted text-muted-foreground ring-muted-foreground/25",
      )}
      aria-hidden
    >
      {initial}
    </span>
  );
}

export const MessageBubble: FC<MessageBubbleProps> = ({
  role,
  content,
  isStreaming,
  avatarUrl,
  displayName,
  toolCalls,
}) => {
  const isUser = role === "user";
  const ariaLabel = isUser ? "사용자 메시지" : "어시스턴트 메시지";
  const label = displayName?.trim() || (isUser ? "사용자" : "어시스턴트");

  return (
    <article
      role="article"
      aria-label={ariaLabel}
      className={cn(
        "flex w-full items-end gap-2",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      {!isUser && (
        <AvatarGlyph avatarUrl={avatarUrl} name={label} isUser={isUser} />
      )}
      <div
        className={cn(
          "flex min-w-0 max-w-[85%] flex-col gap-0.5",
          isUser && "items-end",
        )}
      >
        <span
          className={cn(
            "text-muted-foreground px-0.5 text-xs font-medium",
            isUser ? "text-right" : "text-left",
          )}
        >
          {label}
        </span>
        <div
          className={cn(
            "rounded-lg px-3 py-2 text-sm",
            isUser
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground",
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{content}</p>
          ) : (
            <MarkdownContent content={content} />
          )}
          {isStreaming && (
            <span aria-hidden className="ml-0.5 inline-block animate-pulse">
              |
            </span>
          )}
        </div>
        {role === "assistant" && toolCalls && toolCalls.length > 0 && (
          <div className="mt-2 w-full space-y-2">
            <ul className="space-y-2" aria-label="MCP 도구 호출">
              {toolCalls.map((t) => (
                <li key={t.id}>
                  <ToolCallCard tool={t} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {isUser && (
        <AvatarGlyph avatarUrl={avatarUrl} name={label} isUser={isUser} />
      )}
    </article>
  );
};
