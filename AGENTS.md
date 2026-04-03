# AI Chat App — Agent Rules

## Project Context & Operations

**Business Goal:** Build an AI chat app (MCP Host & Client) with Gemini LLM, tool-calling via MCP servers, and streaming responses. Chat sessions, messages, and MCP server configs persist in **Supabase**; profiles, active session id, and Gemini model choice use **localStorage**.

**Tech Stack:** Next.js 16 (App Router) · React 19 · TypeScript 5 · Tailwind CSS v4 · shadcn/ui · Lucide icons · Gemini API

**Operational Commands:**

```bash
pnpm install          # install dependencies
pnpm dev              # start dev server (http://localhost:3000)
pnpm build            # production build
pnpm start            # start production server
pnpm typecheck        # tsc --noEmit
pnpm lint             # eslint
pnpm format           # prettier
pnpm test             # vitest
```

**Environment Variables (`.env.local` — never commit):**

- `GEMINI_API_KEY` — Gemini API key
- `LLM_MODEL` — model name (default: `gemini-2.0-flash`)
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon (public) key for browser client

---

## Golden Rules

**Immutable — never break these:**

- Never call Gemini or any external API from client-side code. Server-side Route Handlers only.
- Never commit `.env.local` or any file containing real API keys.
- Never bypass TypeScript strict mode (`noImplicitAny`, `strictNullChecks`).
- Never store API keys in localStorage.

**Do:**

- Use `pnpm` exclusively — no npm or yarn.
- Keep every file <= 500 LOC; split at single-responsibility boundaries.
- Use shadcn/ui primitives before writing custom UI components.
- Use Lucide for all icons (`lucide-react`).
- Handle all LLM errors (401/403/429/5xx) with unified error codes defined in `lib/errors.ts`.
- Support `AbortController` for cancelling in-flight streams.
- Use semantic HTML and keyboard navigation in all UI components.

**Don't:**

- Don't introduce a global state store (Zustand, Redux) without prior justification.
- Don't add an extra server DB or ORM beyond Supabase for this app unless justified.
- Don't add dependencies without checking if shadcn/ui or the standard library already covers the need.
- Don't log sensitive fields (API keys, user tokens) anywhere in server logs.

---

## Standards & References

**TypeScript:** strict mode enforced; `@/*` path alias maps to project root; avoid `any` — if unavoidable, add a comment explaining why.

**Naming conventions:**

- Components: PascalCase filenames (`MessageBubble.tsx`)
- Hooks: camelCase with `use-` prefix (`use-chat.ts`)
- Utilities: kebab-case (`storage.ts`, `errors.ts`)

**Commit format:** `type(scope): short description`
Types: `feat` · `fix` · `refactor` · `chore` · `docs` · `test`

**Planned file structure:**

```
app/
  layout.tsx
  page.tsx
  api/
    chat/
      stream/route.ts
components/
  ui/              <- shadcn primitives (auto-generated, do not hand-edit)
  chat/            <- chat timeline, message bubbles, streaming cursor
  mcp/             <- MCP tool result cards
  layout/          <- header, shell
hooks/
  use-chat.ts
  use-mcp-servers.ts
  use-local-storage.ts
lib/
  llm/             <- Gemini adapter + streaming utils
  mcp/             <- MCP client logic
  storage.ts       <- localStorage helpers
  errors.ts        <- unified error codes and mapping
  types.ts         <- shared domain types
```

**Maintenance Policy:** When a rule conflicts with actual code, propose an update to the relevant `AGENTS.md` before making the change.

---

## Context Map

- **[API Route Handlers (app/api/)](./app/api/AGENTS.md)** — Implementing `/api/chat/stream` or any Route Handler; LLM calls, SSE, MCP proxying.
- **[UI Components (components/)](./components/AGENTS.md)** — Building chat bubbles, MCP result cards, model/server management UI with shadcn/ui and Tailwind.
- **[Custom Hooks (hooks/)](./hooks/AGENTS.md)** — Client state, streaming management, MCP server list, localStorage sync.
- **[Lib / Utilities (lib/)](./lib/AGENTS.md)** — Gemini adapter, MCP client, localStorage helpers, shared types, and error mapping.
