"use client";

import { useEffect } from "react";

import { useLocalStorage } from "./use-local-storage";

export type AppTheme = "light" | "dark" | "pop" | "classic" | "rainbow";

const STORAGE_KEY = "app-theme";

const DEFAULT_THEME: AppTheme = "light";

function applyThemeToDocument(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("dark", "pop", "classic", "rainbow");
  root.dataset.theme = theme;

  if (theme === "light") {
    return;
  }
  root.classList.add(theme);
}

export function useTheme() {
  const [theme, setTheme] = useLocalStorage<AppTheme>(
    STORAGE_KEY,
    DEFAULT_THEME,
  );

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  return { theme, setTheme };
}
