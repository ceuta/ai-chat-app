"use client";

import { Palette } from "lucide-react";

import type { AppTheme } from "@/hooks/use-theme";
import { useTheme } from "@/hooks/use-theme";

const THEMES: { value: AppTheme; label: string }[] = [
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
  { value: "pop", label: "팝" },
  { value: "classic", label: "클래식" },
  { value: "rainbow", label: "레인보우" },
];

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center gap-2">
      <Palette
        className="text-muted-foreground size-4 shrink-0"
        aria-hidden
      />
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value as AppTheme)}
        className="border-input bg-background text-foreground focus-visible:ring-ring h-9 min-w-[9rem] rounded-lg border px-2 text-sm outline-none focus-visible:ring-2"
        aria-label="테마 선택"
      >
        {THEMES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </select>
    </div>
  );
}
