# lib — Utilities & Adapters

## Module Context

Shared server-side and isomorphic utilities. Provides the Gemini LLM adapter, MCP client wrapper, localStorage helpers, Supabase browser client + DB row mappers, shared TypeScript types, and error mapping. Server-only modules must never be imported from client components or hooks.

**Planned sub-folders and files:**

- `llm/gemini.ts` — Gemini SDK adapter, streaming helpers, model config.
- `mcp/client.ts` — MCP client, tool-call parsing, server connection management.
- `storage.ts` — typed localStorage read/write with SSR-safe fallback.
- `supabase.ts` — browser `createClient` singleton (`NEXT_PUBLIC_*` env).
- `supabase-mappers.ts` — map Supabase rows ↔ domain types from `types.ts`.
- `errors.ts` — unified `AppErrorCode` type and HTTP status → code mapping.
- `types.ts` — shared domain types (`Message`, `McpServer`, `ToolCall`, `AppError`).

---

## Tech Stack & Constraints

- **Gemini SDK:** `@google/generative-ai` — server only. Mark with `import "server-only"` to prevent accidental client bundling.
- **MCP SDK:** `@modelcontextprotocol/sdk` — server only.
- **Client-safe modules:** `storage.ts`, `types.ts`, `errors.ts`, `supabase.ts`, `supabase-mappers.ts` (no Node APIs in those; `supabase.ts` uses `@supabase/supabase-js` in the browser only).
- Do not add a dependency that adds >50 kB to the client bundle without explicit justification.
- Validate all `process.env` values at module load time — throw early with a clear message if required vars are missing.

---

## Implementation Patterns

**Gemini adapter:**

```typescript
// lib/llm/gemini.ts
import "server-only";
import { GoogleGenerativeAI } from "@google/generative-ai";

if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");

const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export function getModel(modelName = process.env.LLM_MODEL ?? "gemini-2.0-flash") {
  return client.getGenerativeModel({ model: modelName });
}

export async function* streamChat(messages: Message[], signal?: AbortSignal) {
  const model = getModel();
  // map messages → Gemini content format, stream response …
}
```

**Error mapping:**

```typescript
// lib/errors.ts
export type AppErrorCode = "UNAUTHORIZED" | "RATE_LIMITED" | "SERVER_ERROR" | "MCP_ERROR";

export interface AppError {
  code: AppErrorCode;
  message: string;
}

export function mapHttpError(status: number): AppErrorCode {
  if (status === 401 || status === 403) return "UNAUTHORIZED";
  if (status === 429) return "RATE_LIMITED";
  return "SERVER_ERROR";
}
```

**localStorage helpers:**

```typescript
// lib/storage.ts
export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}
```

**Shared types (`lib/types.ts`):**

```typescript
export interface Message {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  createdAt: number;
}

export interface McpServer {
  id: string;
  name: string;
  command: string;
  args: string[];
}

export interface ToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
  output?: unknown;
}
```

---

## Testing Strategy

```bash
pnpm test lib
```

Unit test adapters with mocked SDK responses (`vi.mock("@google/generative-ai")`). Test `mapHttpError` with boundary status values (400, 401, 403, 429, 500). Test `readStorage`/`writeStorage` with `vi.stubGlobal("localStorage", ...)`.

---

## Local Golden Rules

**Do:**

- Add `import "server-only"` to `lib/llm/*` and `lib/mcp/*` to enforce the server boundary.
- Keep `lib/types.ts` as the single source of truth for shared domain types.
- Throw at module initialization if a required `process.env` variable is missing.
- Return typed `AppError` objects — never throw raw strings.

**Don't:**

- Don't import `lib/llm/*` or `lib/mcp/*` from client components or hooks.
- Don't swallow errors silently — re-throw or return a typed `AppError`.
- Don't `console.log` values that may contain API keys, tokens, or user PII.
