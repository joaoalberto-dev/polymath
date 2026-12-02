export const TOKEN_PATH = "/api/tutor/token";
export const CHAT_PATH = "/api/tutor/chat";
export const MODELS_PATH = "/api/tutor/models";

export type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export type TokenStatus = { configured: boolean };

export type TutorErrorCode =
  | "invalid-request"
  | "invalid-token"
  | "missing-token"
  | "model-not-allowed"
  | "cross-site"
  | "upstream-unavailable";

export type TutorError = { error: TutorErrorCode };

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = { role: ChatRole; content: string };

export type ChatRequest = { model: string; messages: ChatMessage[] };

export type TutorModel = { id: string; label: string };

export type ModelList = { models: TutorModel[]; default: string };

const MAX_TOKEN_LENGTH = 256;

const TUTOR_ERROR_CODES: readonly string[] = [
  "invalid-request",
  "invalid-token",
  "missing-token",
  "model-not-allowed",
  "cross-site",
  "upstream-unavailable",
] satisfies TutorErrorCode[];

const CHAT_ROLES: readonly string[] = ["system", "user", "assistant"] satisfies ChatRole[];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** A token becomes a cookie value, so it must not contain separators, spaces or quotes. */
export function isTokenShaped(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_TOKEN_LENGTH &&
    /^[\w.~+/=-]+$/.test(value)
  );
}

export function isTokenStatus(value: unknown): value is TokenStatus {
  return isRecord(value) && typeof value.configured === "boolean";
}

export function isTutorError(value: unknown): value is TutorError {
  return (
    isRecord(value) && typeof value.error === "string" && TUTOR_ERROR_CODES.includes(value.error)
  );
}

function isChatMessage(value: unknown): value is ChatMessage {
  return (
    isRecord(value) &&
    typeof value.role === "string" &&
    CHAT_ROLES.includes(value.role) &&
    typeof value.content === "string"
  );
}

export function isChatRequest(value: unknown): value is ChatRequest {
  return (
    isRecord(value) &&
    typeof value.model === "string" &&
    value.model.length > 0 &&
    Array.isArray(value.messages) &&
    value.messages.length > 0 &&
    value.messages.every(isChatMessage)
  );
}

function isTutorModel(value: unknown): value is TutorModel {
  return isRecord(value) && typeof value.id === "string" && typeof value.label === "string";
}

export function isModelList(value: unknown): value is ModelList {
  return (
    isRecord(value) &&
    Array.isArray(value.models) &&
    value.models.every(isTutorModel) &&
    value.models.some((model) => model.id === value.default)
  );
}
