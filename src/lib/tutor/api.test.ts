import * as fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import { handleTutorApi as handle } from "./api";
import type { ModelTier } from "./model-tier";
import { modelsFor } from "./models";
import { CHAT_PATH, type Fetcher, MODELS_PATH, TOKEN_PATH } from "./protocol";
import { tokenCookie } from "./token-cookie";

const handleTutorApi = (incoming: Request, upstream: Fetcher, tier: ModelTier = "any") =>
  handle(incoming, upstream, tier);

const ORIGIN = "https://polymath.test";
const TOKEN = "sk-or-v1-abc123";
const COOKIE = tokenCookie(TOKEN).split(";")[0] ?? "";

function request(path: string, init: RequestInit & { sameOrigin?: boolean } = {}) {
  const { sameOrigin = true, headers, ...rest } = init;
  return new Request(`${ORIGIN}${path}`, {
    ...rest,
    headers: { ...(sameOrigin && { "Sec-Fetch-Site": "same-origin" }), ...headers },
  });
}

const upstreamReturning = (response: Response | Error) =>
  vi.fn<Fetcher>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });

const unusedUpstream = () =>
  vi.fn<Fetcher>(async () => {
    throw new Error("upstream must not be called");
  });

describe("tutor API: token", () => {
  test("reports whether a token cookie is present", async () => {
    const absent = await handleTutorApi(request(TOKEN_PATH), unusedUpstream());
    expect(await absent.json()).toEqual({ configured: false });
    expect(absent.headers.get("Cache-Control")).toBe("no-store");

    const present = await handleTutorApi(
      request(TOKEN_PATH, { headers: { Cookie: COOKIE } }),
      unusedUpstream(),
    );
    expect(await present.json()).toEqual({ configured: true });
  });

  test("saves a token OpenRouter accepts as an HttpOnly cookie", async () => {
    const upstream = upstreamReturning(new Response("{}"));
    const response = await handleTutorApi(
      request(TOKEN_PATH, { method: "PUT", body: JSON.stringify({ token: TOKEN }) }),
      upstream,
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("Set-Cookie")).toBe(tokenCookie(TOKEN));
    expect(upstream).toHaveBeenCalledWith("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  });

  test("rejects a token OpenRouter refuses without setting a cookie", async () => {
    const response = await handleTutorApi(
      request(TOKEN_PATH, { method: "PUT", body: JSON.stringify({ token: TOKEN }) }),
      upstreamReturning(new Response(null, { status: 401 })),
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid-token" });
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  test.each([
    ["an error status", new Response(null, { status: 503 })],
    ["a network failure", new Error("offline")],
  ])("reports OpenRouter as unavailable on %s", async (_, outcome) => {
    const response = await handleTutorApi(
      request(TOKEN_PATH, { method: "PUT", body: JSON.stringify({ token: TOKEN }) }),
      upstreamReturning(outcome),
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "upstream-unavailable" });
  });

  test.each([["not json"], [JSON.stringify({ token: "a b" })], [JSON.stringify(null)]])(
    "rejects a malformed body %s",
    async (body) => {
      const response = await handleTutorApi(
        request(TOKEN_PATH, { method: "PUT", body }),
        unusedUpstream(),
      );
      expect(response.status).toBe(400);
    },
  );

  test("removes the token by expiring the cookie", async () => {
    const response = await handleTutorApi(
      request(TOKEN_PATH, { method: "DELETE" }),
      unusedUpstream(),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });

  test("refuses changes from other origins", async () => {
    for (const site of [undefined, "cross-site", "same-site"]) {
      const response = await handleTutorApi(
        request(TOKEN_PATH, {
          method: "PUT",
          sameOrigin: false,
          headers: site ? { "Sec-Fetch-Site": site } : {},
          body: JSON.stringify({ token: TOKEN }),
        }),
        unusedUpstream(),
      );
      expect(response.status).toBe(403);
    }
  });

  test("refuses unsupported methods and paths", async () => {
    const patch = await handleTutorApi(request(TOKEN_PATH, { method: "PATCH" }), unusedUpstream());
    expect(patch.status).toBe(405);
    expect(patch.headers.get("Allow")).toBe("GET, PUT, DELETE");

    const missing = await handleTutorApi(request("/api/tutor/nope"), unusedUpstream());
    expect(missing.status).toBe(404);
  });
});

const sendOnFreeTier = (body: object) =>
  handleTutorApi(
    request(CHAT_PATH, { method: "POST", headers: { Cookie: COOKIE }, body: JSON.stringify(body) }),
    upstreamReturning(new Response("data: {}\n\n")),
    "free",
  );

describe("tutor API: chat", () => {
  const chat = { model: "openai/gpt-5", messages: [{ role: "user", content: "Hi" }] };

  test("streams OpenRouter's completion using the cookie's token", async () => {
    const upstream = upstreamReturning(
      new Response("data: {}\n\n", { headers: { "Content-Type": "text/event-stream" } }),
    );
    const response = await handleTutorApi(
      request(CHAT_PATH, {
        method: "POST",
        headers: { Cookie: COOKIE },
        body: JSON.stringify({ ...chat, extra: "dropped" }),
      }),
      upstream,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/event-stream");
    expect(await response.text()).toBe("data: {}\n\n");

    const [url, init] = upstream.mock.calls[0] ?? [];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(init?.headers).toMatchObject({
      Authorization: `Bearer ${TOKEN}`,
      "HTTP-Referer": ORIGIN,
      "X-Title": "Polymath",
    });
    expect(JSON.parse(String(init?.body))).toEqual({ ...chat, stream: true });
  });

  test("property: a forwarded reply forbids proxies from transforming it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 200, max: 599 }),
        fc.constantFrom("text/event-stream", "application/json"),
        async (status, contentType) => {
          const response = await handleTutorApi(
            request(CHAT_PATH, {
              method: "POST",
              headers: { Cookie: COOKIE },
              body: JSON.stringify(chat),
            }),
            upstreamReturning(
              new Response(null, { status, headers: { "Content-Type": contentType } }),
            ),
          );
          expect(response.headers.get("Cache-Control")).toBe("no-store, no-transform");
        },
      ),
    );
  });

  test("passes OpenRouter's error status through", async () => {
    const response = await handleTutorApi(
      request(CHAT_PATH, {
        method: "POST",
        headers: { Cookie: COOKIE },
        body: JSON.stringify(chat),
      }),
      upstreamReturning(Response.json({ error: { code: 402 } }, { status: 402 })),
    );
    expect(response.status).toBe(402);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(await response.json()).toEqual({ error: { code: 402 } });
  });

  test("reports OpenRouter as unavailable on a network failure", async () => {
    const response = await handleTutorApi(
      request(CHAT_PATH, {
        method: "POST",
        headers: { Cookie: COOKIE },
        body: JSON.stringify(chat),
      }),
      upstreamReturning(new Error("offline")),
    );
    expect(response.status).toBe(502);
  });

  test("allows only :free models on the free tier", async () => {
    const paid = await sendOnFreeTier({ ...chat, model: "openai/gpt-5" });
    expect(paid.status).toBe(403);
    expect(await paid.json()).toEqual({ error: "model-not-allowed" });
    expect(
      (await sendOnFreeTier({ ...chat, model: "meta-llama/llama-3.3-70b-instruct:free" })).status,
    ).toBe(200);
  });

  test("requires a saved token, a valid body and POST", async () => {
    const noToken = await handleTutorApi(
      request(CHAT_PATH, { method: "POST", body: JSON.stringify(chat) }),
      unusedUpstream(),
    );
    expect(noToken.status).toBe(401);
    expect(await noToken.json()).toEqual({ error: "missing-token" });

    const invalid = await handleTutorApi(
      request(CHAT_PATH, { method: "POST", headers: { Cookie: COOKIE }, body: "{}" }),
      unusedUpstream(),
    );
    expect(invalid.status).toBe(400);

    const get = await handleTutorApi(request(CHAT_PATH), unusedUpstream());
    expect(get.status).toBe(405);
  });
});

describe("tutor API: models", () => {
  test("lists the models of the Worker's tier", async () => {
    const free = await handleTutorApi(request(MODELS_PATH), unusedUpstream(), "free");
    expect(await free.json()).toEqual(modelsFor("free"));
    expect(free.headers.get("Cache-Control")).toBe("no-store");

    const any = await handleTutorApi(request(MODELS_PATH), unusedUpstream(), "any");
    expect(await any.json()).toEqual(modelsFor("any"));
  });

  test("only answers GET", async () => {
    const response = await handleTutorApi(
      request(MODELS_PATH, { method: "POST" }),
      unusedUpstream(),
    );
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET");
  });
});
