# app/api — Route Handler Rules

## Module Context

All server-side LLM and MCP logic lives here. Route Handlers are the **only** place allowed to call Gemini, MCP servers, or any external API. Client components and hooks must never bypass this boundary.

**Primary route:** `POST /api/chat/stream` — accepts user message + conversation history, streams a Gemini response via SSE.

**Server-side dependencies:** `@google/generative-ai` (Gemini SDK), MCP client from `@/lib/mcp`, error mapping from `@/lib/errors`.

---

## Tech Stack & Constraints

- **Runtime:** Node.js (`export const runtime = "nodejs"`). Use Edge only if no native modules are required. MCP stdio transport requires Node.
- **Streaming:** Return a `ReadableStream` with `Content-Type: text/event-stream`.
- **Cancellation:** Always accept and forward `req.signal` (`AbortSignal`) to all external calls.
- **Validation:** Validate request bodies with Zod or inline type guards before any processing.
- **No direct fetch to external APIs** from `route.ts` — delegate to `@/lib/llm` and `@/lib/mcp` adapters.

---

## Implementation Patterns

**SSE Route Handler skeleton:**

```typescript
// app/api/chat/stream/route.ts
import { type NextRequest } from "next/server";
import { streamChat } from "@/lib/llm/gemini";
import { mapHttpError } from "@/lib/errors";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  // validate body …

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChat(body.messages, req.signal)) {
          controller.enqueue(new TextEncoder().encode(`data: ${chunk}\n\n`));
        }
        controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
```

**Error response shape (all failure paths):**

```typescript
{ error: { code: "RATE_LIMITED" | "UNAUTHORIZED" | "SERVER_ERROR" | "MCP_ERROR", message: string } }
```

HTTP status → error code: `401/403` → `UNAUTHORIZED` · `429` → `RATE_LIMITED` · `5xx` → `SERVER_ERROR`

---

## Testing Strategy

```bash
pnpm test app/api        # unit tests scoped to this folder
```

Mock the Gemini SDK with `vi.mock("@google/generative-ai")`. Never use real API keys in tests. Use `msw` for integration-style HTTP mocking if needed.

---

## Local Golden Rules

**Do:**

- Always pipe `req.signal` to Gemini/MCP calls so client cancellation propagates.
- Return structured error JSON (`{ error: { code, message } }`) on every failure path.
- Keep `route.ts` thin — delegate all business logic to `@/lib/llm` or `@/lib/mcp`.

**Don't:**

- Don't expose raw Gemini SDK error messages to the client — map them through `@/lib/errors`.
- Don't cache streaming responses.
- Don't read `process.env` directly in `route.ts` — let `@/lib/llm/gemini.ts` own env access.
