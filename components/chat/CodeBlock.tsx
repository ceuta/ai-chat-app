"use client";

import { useCallback, useRef, useState, type FC, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  children: ReactNode;
  className?: string;
}

export const CodeBlock: FC<CodeBlockProps> = ({ children, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    const codeEl = containerRef.current?.querySelector("code");
    const text = codeEl?.textContent ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard denied or unavailable
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn("group relative my-2", className)}
    >
      <Button
        type="button"
        variant="secondary"
        size="icon-sm"
        className="absolute right-2 top-2 z-10 opacity-60 transition-opacity hover:opacity-100 group-hover:opacity-100"
        onClick={() => void copy()}
        aria-label={copied ? "복사됨" : "코드 복사"}
      >
        {copied ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <Copy className="size-4" aria-hidden />
        )}
      </Button>
      <pre className="overflow-x-auto rounded-md border border-border bg-muted/90 pt-9 pr-10 pb-3 pl-3 text-xs leading-relaxed">
        {children}
      </pre>
    </div>
  );
};
