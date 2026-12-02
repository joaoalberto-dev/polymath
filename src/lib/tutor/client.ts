import {
  CHAT_PATH,
  type ChatRequest,
  type Fetcher,
  isModelList,
  isTokenStatus,
  isTutorError,
  type ModelList,
  MODELS_PATH,
  TOKEN_PATH,
} from "./protocol";
import { finishSse, readSseChunk, type StreamEvent } from "./stream";

export type TokenProblem = "invalid-token" | "unavailable";

export type SaveTokenResult = { ok: true } | { ok: false; problem: TokenProblem };

async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/** Resolves to `undefined` when the tutor API cannot be reached. */
export async function readTokenStatus(fetcher: Fetcher): Promise<boolean | undefined> {
  try {
    const response = await fetcher(TOKEN_PATH, { cache: "no-store" });
    const body = await readBody(response);
    return response.ok && isTokenStatus(body) ? body.configured : undefined;
  } catch {
    return undefined;
  }
}

/** Resolves to `undefined` when the tutor API cannot be reached. */
export async function readModels(fetcher: Fetcher): Promise<ModelList | undefined> {
  try {
    const response = await fetcher(MODELS_PATH);
    const body = await readBody(response);
    return response.ok && isModelList(body) ? body : undefined;
  } catch {
    return undefined;
  }
}

export async function saveToken(fetcher: Fetcher, token: string): Promise<SaveTokenResult> {
  try {
    const response = await fetcher(TOKEN_PATH, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });
    if (response.ok) return { ok: true };
    const body = await readBody(response);
    const rejected =
      isTutorError(body) && (body.error === "invalid-token" || body.error === "invalid-request");
    return { ok: false, problem: rejected ? "invalid-token" : "unavailable" };
  } catch {
    return { ok: false, problem: "unavailable" };
  }
}

export async function removeToken(fetcher: Fetcher): Promise<boolean> {
  try {
    return (await fetcher(TOKEN_PATH, { method: "DELETE" })).ok;
  } catch {
    return false;
  }
}

export type ChatProblem =
  | "missing-token"
  | "model-not-allowed"
  | "rate-limited"
  | "unavailable"
  | "aborted";

export type ChatResult = { ok: true } | { ok: false; problem: ChatProblem };

type StreamChatOptions = { signal: AbortSignal; onText: (text: string) => void };

async function rejection(response: Response): Promise<ChatProblem> {
  const body = await readBody(response);
  if (isTutorError(body)) {
    if (body.error === "missing-token" || body.error === "invalid-token") return "missing-token";
    if (body.error === "model-not-allowed") return "model-not-allowed";
  }
  if (response.status === 401) return "missing-token";
  if (response.status === 429) return "rate-limited";
  return "unavailable";
}

/** Streams the tutor's reply, handing each piece of text to `onText` as it arrives. */
export async function streamChat(
  fetcher: Fetcher,
  chat: ChatRequest,
  { signal, onText }: StreamChatOptions,
): Promise<ChatResult> {
  try {
    const response = await fetcher(CHAT_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(chat),
      signal,
    });
    if (!response.ok) return { ok: false, problem: await rejection(response) };
    if (!response.body) return { ok: false, problem: "unavailable" };

    const decoder = new TextDecoder();
    let pending = "";
    const handle = (events: StreamEvent[]): ChatResult | undefined => {
      for (const event of events) {
        if (event.type === "text") onText(event.text);
        else if (event.type === "done") return { ok: true };
        else return { ok: false, problem: "unavailable" };
      }
      return undefined;
    };
    const reader = response.body.getReader();
    try {
      for (let read = await reader.read(); !read.done; read = await reader.read()) {
        const state = readSseChunk(pending, decoder.decode(read.value, { stream: true }));
        pending = state.pending;
        const result = handle(state.events);
        if (result) return result;
      }
    } finally {
      reader.cancel().catch(() => undefined);
    }
    return handle(finishSse(pending + decoder.decode())) ?? { ok: true };
  } catch {
    return { ok: false, problem: signal.aborted ? "aborted" : "unavailable" };
  }
}
