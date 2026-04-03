"use client";

import type { FC } from "react";
import { useCallback, useState } from "react";
import { Send, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface ChatInputProps {
  onSend: (text: string) => Promise<boolean>;
  onCancel: () => void;
  isStreaming: boolean;
}

export const ChatInput: FC<ChatInputProps> = ({
  onSend,
  onCancel,
  isStreaming,
}) => {
  const [value, setValue] = useState("");

  const submit = useCallback(async () => {
    const ok = await onSend(value);
    if (ok) {
      setValue("");
    }
  }, [value, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="flex gap-2 border-t border-border bg-background p-4">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="메시지를 입력하세요…"
        disabled={isStreaming}
        className="min-h-[44px] max-h-40 resize-y"
        aria-label="채팅 입력"
      />
      {isStreaming ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onCancel}
          aria-label="생성 중지"
        >
          <Square className="size-4" />
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          onClick={() => void submit()}
          disabled={!value.trim()}
          aria-label="메시지 보내기"
        >
          <Send className="size-4" />
        </Button>
      )}
    </div>
  );
};
