# components — UI Component Rules

## Module Context

All React UI components live here. Built on top of shadcn/ui primitives, Tailwind CSS v4, and Lucide icons. Components are purely presentational — they receive data via props or hooks; they do not fetch data directly.

**Sub-folders:**

- `ui/` — shadcn/ui auto-generated primitives. Never hand-edit these files.
- `chat/` — chat timeline, user/AI message bubbles, streaming cursor.
- `mcp/` — MCP tool result cards (structured display of tool outputs).
- `layout/` — page shell, header (model selector, MCP server button).

---

## Tech Stack & Constraints

- **shadcn/ui:** add components via `pnpm dlx shadcn@latest add <component>`. Never write primitives by hand.
- **Icons:** Lucide only (`lucide-react`). No other icon libraries.
- **Tailwind v4:** utility classes directly on JSX elements. No `@apply` in component files.
- **No inline `style` props** unless the value is genuinely dynamic (e.g., animated width percentage).
- **No data fetching** inside components — use hooks from `@/hooks` or receive props.

---

## Implementation Patterns

**Component file template:**

```typescript
// components/chat/MessageBubble.tsx
import type { FC } from "react";

interface Props {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
}

const MessageBubble: FC<Props> = ({ role, content, isStreaming }) => {
  return (
    <div role="article" aria-label={`${role} message`}>
      <p>{content}</p>
      {isStreaming && <span aria-hidden className="animate-pulse">|</span>}
    </div>
  );
};

export default MessageBubble;
```

**Chat timeline:**

```typescript
// components/chat/ChatTimeline.tsx
// Must use role="log" + aria-live="polite" for accessibility
<div role="log" aria-live="polite" aria-label="Chat messages">
  {messages.map((msg) => <MessageBubble key={msg.id} {...msg} />)}
</div>
```

**Layout structure:**

- **Header:** model selector dropdown, MCP server management button (opens a Dialog).
- **Main:** scrollable `ChatTimeline` with auto-scroll to bottom on new message.
- **Footer:** `<textarea>` input + send `<Button>`; "/" prefix triggers a prompt hint popover.

**Loading/error states:** every async action shows a `Skeleton` or `Spinner` during load, and a friendly message + "Retry" `<Button>` on error.

---

## Testing Strategy

```bash
pnpm test components     # component unit tests
```

Use React Testing Library. Test keyboard navigation, ARIA attributes, and error/loading states explicitly.

---

## Local Golden Rules

**Do:**

- Use shadcn/ui primitives (`Button`, `Input`, `Dialog`, `Textarea`, etc.) before writing custom ones.
- Add `aria-label` or `aria-labelledby` to every interactive element.
- Use `role="log"` with `aria-live="polite"` on the chat timeline.
- Use Tailwind semantic color tokens (`bg-background`, `text-foreground`, `border-border`) — never hard-code hex values.

**Don't:**

- Don't manually edit files in `components/ui/` — regenerate with the shadcn CLI.
- Don't call `fetch` or any API inside a component — use hooks.
- Don't render raw HTML from AI responses without sanitization.
