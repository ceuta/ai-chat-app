"use client";

import { useEffect, useState } from "react";
import { readStorage, writeStorage } from "@/lib/storage";

/**
 * Persisted state with SSR-safe hydration: initial render matches the server, then localStorage is applied.
 */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setValue(readStorage(key, initial));
    setReady(true);
    // `initial` is only the fallback when the key is missing; omit from deps to avoid loops when callers pass inline literals.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    writeStorage(key, value);
  }, [key, value, ready]);

  return [value, setValue] as const;
}
