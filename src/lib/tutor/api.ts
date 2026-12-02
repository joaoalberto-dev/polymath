import {
  CHAT_PATH,
  type ChatRequest,
  type Fetcher,
  isChatRequest,
  isTokenShaped,
  type ModelList,
  MODELS_PATH,
  TOKEN_PATH,
  type TokenStatus,
  type TutorErrorCode,
} from "./protocol";
import { isModelAllowed, type ModelTier } from "./model-tier";
import { modelsFor } from "./models";
import { expiredTokenCookie, readTokenCookie, tokenCookie } from "./token-cookie";

const OPENROUTER_API = "https://openrouter.ai/api/v1";

const NO_STORE = { "Cache-Control": "no-store" };

/** Compressing proxies (such as `next dev`'s rewrites) hold a stream back until it ends. */
const UNTRANSFORMED_STREAM = { "Cache-Control": "no-store, no-transform" };

function json(
  body: TokenStatus | ModelList | { error: TutorErrorCode },
  status: number,
  headers = {},
) {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

const fail = (error: TutorErrorCode, status: number) => json({ error }, status);

function empty(headers: Record<string, string> = {}) {
  return new Response(null, { status: 204, headers: { ...NO_STORE, ...headers } });
}

function methodNotAllowed(allow: string) {
  return new Response(null, { status: 405, headers: { ...NO_STORE, Allow: allow } });
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * The cookie is `SameSite=Strict`, so cross-site requests never carry it. Requiring a same-origin
 * fetch for changes also stops other sites (and the opaque-origin preview iframe) from replacing it.
 */
const isSameOrigin = (request: Request) => request.headers.get("Sec-Fetch-Site") === "same-origin";

async function verifyToken(
  token: string,
  upstream: Fetcher,
): Promise<"valid" | "invalid" | "unavailable"> {
  try {
    const response = await upstream(`${OPENROUTER_API}/key`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) return "valid";
    return response.status === 401 || response.status === 403 ? "invalid" : "unavailable";
  } catch {
    return "unavailable";
  }
}

async function saveToken(request: Request, upstream: Fetcher) {
  const body = await readJson(request);
  const token =
    typeof body === "object" && body !== null && "token" in body ? body.token : undefined;
  if (!isTokenShaped(token)) return fail("invalid-request", 400);

  switch (await verifyToken(token, upstream)) {
    case "valid":
      return empty({ "Set-Cookie": tokenCookie(token) });
    case "invalid":
      return fail("invalid-token", 422);
    case "unavailable":
      return fail("upstream-unavailable", 502);
  }
}

async function handleToken(request: Request, upstream: Fetcher) {
  switch (request.method) {
    case "GET":
      return json(
        { configured: readTokenCookie(request.headers.get("Cookie")) !== undefined },
        200,
      );
    case "PUT":
      return saveToken(request, upstream);
    case "DELETE":
      return empty({ "Set-Cookie": expiredTokenCookie() });
    default:
      return methodNotAllowed("GET, PUT, DELETE");
  }
}

async function forwardChat(chat: ChatRequest, token: string, origin: string, upstream: Fetcher) {
  try {
    const response = await upstream(`${OPENROUTER_API}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "HTTP-Referer": origin,
        "X-Title": "Polymath",
      },
      body: JSON.stringify({ model: chat.model, messages: chat.messages, stream: true }),
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        ...UNTRANSFORMED_STREAM,
        "Content-Type": response.headers.get("Content-Type") ?? "text/event-stream",
      },
    });
  } catch {
    return fail("upstream-unavailable", 502);
  }
}

async function handleChat(request: Request, upstream: Fetcher, tier: ModelTier) {
  if (request.method !== "POST") return methodNotAllowed("POST");
  const token = readTokenCookie(request.headers.get("Cookie"));
  if (token === undefined) return fail("missing-token", 401);
  const chat = await readJson(request);
  if (!isChatRequest(chat)) return fail("invalid-request", 400);
  if (!isModelAllowed(chat.model, tier)) return fail("model-not-allowed", 403);
  return forwardChat(chat, token, new URL(request.url).origin, upstream);
}

export async function handleTutorApi(
  request: Request,
  upstream: Fetcher,
  tier: ModelTier,
): Promise<Response> {
  if (request.method !== "GET" && !isSameOrigin(request)) return fail("cross-site", 403);
  switch (new URL(request.url).pathname) {
    case TOKEN_PATH:
      return handleToken(request, upstream);
    case CHAT_PATH:
      return handleChat(request, upstream, tier);
    case MODELS_PATH:
      return request.method === "GET" ? json(modelsFor(tier), 200) : methodNotAllowed("GET");
    default:
      return new Response(null, { status: 404, headers: NO_STORE });
  }
}
