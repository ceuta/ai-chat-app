# hooks — Custom Hook Rules

## Module Context

Client-side state and side-effect management. Hooks encapsulate streaming chat logic, MCP server configuration, and persistence (Supabase for sessions/messages/MCP configs; localStorage for UI prefs). All Gemini/MCP traffic goes through `fetch` to `app/api` — never directly to Gemini or MCP servers from the client.

**Planned hooks:**

- `use-chat.ts` — message history, streaming state, send/cancel; messages load/save via Supabase.
- `use-mcp-servers.ts` — CRUD for MCP server configs in Supabase.
- `use-local-storage.ts` — generic typed localStorage read/write with SSR safety.

---

## Tech Stack & Constraints

- React 19 built-in hooks only (`useState`, `useEffect`, `useRef`, `useCallback`, `useReducer`). No external state libraries in MVP.
- SSE consumption via `fetch` + `ReadableStream` reader — **not** `EventSource` (fetch supports `AbortController`; EventSource does not).
- localStorage access must be guarded with `typeof window !== "undefined"` for SSR safety.
- Hooks must be exported as named exports from their file, not default exports.

---

## Implementation Patterns

**Streaming chat hook:**

```typescript
// hooks/use-chat.ts
import { useCallback, useRef, useState } from "react";
import type { Message } from "@/lib/types";

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(async (content: string) => {
    abortRef.current = new AbortController();
    setIsStreaming(true);
    setError(null);
    try {
      const res = await fetch("/api/chat/stream", {
        method: "POST",
        body: JSON.stringify({ messages: [...messages, { role: "user", content }] }),
        signal: abortRef.current.signal,
      });
      // read SSE stream …
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError("Something went wrong. Try again.");
    } finally {
      setIsStreaming(false);
    }
  }, [messages]);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  return { messages, isStreaming, error, send, cancel };
}
```

**Generic localStorage hook:**

```typescript
// hooks/use-local-storage.ts
import { useEffect, useState } from "react";
import { readStorage, writeStorage } from "@/lib/storage";

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readStorage(key, initial));

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
```

---

## Testing Strategy

```bash
pnpm test hooks
```

Use `renderHook` from React Testing Library. Mock `fetch` with `vi.fn()` for streaming tests. Test the `cancel` path to ensure `AbortError` is handled silently.

---

## Local Golden Rules

**Do:**

- Always return a `cancel` function alongside any streaming hook.
- Clean up effects: return a cleanup function from `useEffect` (abort controllers, event listeners).
- Persist MCP server config on every mutation via Supabase (`use-mcp-servers`).
- Show user-friendly error strings, not raw error objects.

**Don't:**

- Don't call Gemini or MCP servers directly from hooks — always go through `/api/*`.
- Don't store sensitive values (user-entered API keys) in localStorage without displaying the security warning banner.
- Don't use `localStorage` without an SSR guard (`typeof window !== "undefined"`).
