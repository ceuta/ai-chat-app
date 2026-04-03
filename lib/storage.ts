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
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota / private mode — ignore
  }
}

export function removeStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** localStorage key for a chat session's messages */
export function chatMessagesStorageKey(sessionId: string): string {
  return `chat-messages:${sessionId}`;
}

/** Gemini 호출 모델 선택(채팅 UI) */
export const GEMINI_MODEL_STORAGE_KEY = "chat-gemini-model";
