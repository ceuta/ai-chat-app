# Gemini 호출 모델 선택

## 개요

채팅 입력 영역 상단에서 **호출할 Gemini 모델**을 선택할 수 있습니다. 무료 티어에서 모델별 일일·분당 할당량이 분리되어 있을 때, 한 모델의 한도가 찼을 때 다른 모델로 전환하는 데 사용합니다.

## UI 동작

- **모델** 드롭다운에서 다음 중 하나를 선택합니다.
  - Gemini 2.5 Pro (`gemini-2.5-pro`)
  - Gemini 2.5 Flash (`gemini-2.5-flash`) — 기본 선택
  - Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`)
- 선택 값은 브라우저 **localStorage** 키 `chat-gemini-model`에 저장되어 새로고침 후에도 유지됩니다.
- 스트리밍 중에는 모델을 바꿀 수 없습니다.

## 서버·API

- 클라이언트는 `POST /api/chat/stream` 및 `POST /api/chat/title` 요청 본문에 `model` 필드(위 ID 중 하나)를 보냅니다.
- 서버는 `lib/types.ts`의 `isGeminiModelId`로 허용 목록만 통과시킵니다. 잘못된 값이면 `400`과 메시지 `지원하지 않는 모델입니다.`를 반환합니다.
- 요청에 `model`을 **보내지 않으면** 서버는 환경 변수 `LLM_MODEL`이 있으면 그 값을, 없으면 `lib/llm/gemini.ts`의 기본값(`gemini-2.5-flash-lite`)을 사용합니다.

## 관련 코드

- 허용 모델 정의: [`lib/types.ts`](../lib/types.ts) — `GEMINI_MODELS`, `DEFAULT_GEMINI_MODEL_ID`
- 스토리지 키: [`lib/storage.ts`](../lib/storage.ts) — `GEMINI_MODEL_STORAGE_KEY`
