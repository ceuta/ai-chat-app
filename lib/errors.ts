export type AppErrorCode =
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "MCP_ERROR";

export interface AppError {
  code: AppErrorCode;
  message: string;
  /** 추가 안내 (원인·대응). 민감 정보는 포함하지 않음. */
  detail?: string;
}

export function mapHttpError(status: number): AppErrorCode {
  if (status === 401 || status === 403) return "UNAUTHORIZED";
  if (status === 429) return "RATE_LIMITED";
  return "SERVER_ERROR";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getHttpStatus(err: unknown): number | undefined {
  if (isRecord(err) && typeof err.status === "number") {
    return err.status;
  }
  return undefined;
}

function safeErrorMessage(err: unknown): string | undefined {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return undefined;
}

/** Map Gemini / fetch errors to a stable client-facing code and optional detail. */
export function mapUnknownToAppError(err: unknown): AppError {
  const status = getHttpStatus(err);
  if (status !== undefined) {
    const code = mapHttpError(status);
    const baseMessage = userMessageForCode(code);
    const detail = detailForCode(code, safeErrorMessage(err));
    return {
      code,
      message: baseMessage,
      ...(detail ? { detail } : {}),
    };
  }

  const fallbackMsg = safeErrorMessage(err);
  return {
    code: "SERVER_ERROR",
    message: userMessageForCode("SERVER_ERROR"),
    ...(fallbackMsg && !looksSensitive(fallbackMsg)
      ? { detail: `상세: ${truncateDetail(fallbackMsg)}` }
      : {}),
  };
}

function looksSensitive(s: string): boolean {
  const lower = s.toLowerCase();
  return (
    lower.includes("authorization:") ||
    /\bbearer\s+\S{8,}/i.test(s) ||
    /sk-[a-z0-9]{20,}/i.test(s)
  );
}

function truncateDetail(s: string, max = 200): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

function detailForCode(
  code: AppErrorCode,
  rawMessage?: string,
): string | undefined {
  switch (code) {
    case "UNAUTHORIZED":
      return "Google AI Studio에서 발급한 GEMINI_API_KEY가 올바른지, .env.local에 저장되어 있는지 확인하세요.";
    case "RATE_LIMITED":
      return "Gemini API 분당/일일 요청 한도에 도달했을 수 있습니다. MCP 도구를 켠 채로 대화하면 한 턴에 여러 번 API가 호출됩니다. 1~2분 후 다시 시도하거나, 채팅에서 MCP 도구를 끄고 짧게 질문해 보세요.";
    case "MCP_ERROR":
      return "MCP 서버 프로세스 또는 네트워크 연결을 확인하세요.";
    case "SERVER_ERROR":
      if (rawMessage && !looksSensitive(rawMessage)) {
        return truncateDetail(rawMessage);
      }
      return "일시적인 서버 또는 네트워크 오류일 수 있습니다. 잠시 후 다시 시도하세요.";
  }
}

function userMessageForCode(code: AppErrorCode): string {
  switch (code) {
    case "UNAUTHORIZED":
      return "API 키가 없거나 잘못되었습니다.";
    case "RATE_LIMITED":
      return "요청이 너무 많습니다. 잠시 후 다시 시도하세요.";
    case "SERVER_ERROR":
      return "문제가 발생했습니다. 다시 시도해 주세요.";
    case "MCP_ERROR":
      return "MCP 서버와 통신할 수 없습니다.";
  }
}
