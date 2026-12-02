import { describe, expect, test, vi } from "vitest";
import { readModels, readTokenStatus, removeToken, saveToken, streamChat } from "./client";
import { CHAT_PATH, type ChatRequest, type Fetcher, MODELS_PATH, TOKEN_PATH } from "./protocol";

const returning = (response: Response | Error) =>
  vi.fn<Fetcher>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });

describe("tutor client", () => {
  test("reads whether a token is configured", async () => {
    expect(await readTokenStatus(returning(Response.json({ configured: true })))).toBe(true);
    expect(await readTokenStatus(returning(Response.json({ configured: false })))).toBe(false);
  });

  test.each([
    ["a non-API response", new Response("<html>", { status: 404 })],
    ["a malformed body", Response.json({ configured: "yes" })],
    ["a network failure", new Error("offline")],
  ])("reads an unreachable API on %s", async (_, outcome) => {
    expect(await readTokenStatus(returning(outcome))).toBeUndefined();
  });

  test("reads the models the tutor offers", async () => {
    const list = { models: [{ id: "a:free", label: "A" }], default: "a:free" };
    const fetcher = returning(Response.json(list));
    expect(await readModels(fetcher)).toEqual(list);
    expect(fetcher).toHaveBeenCalledWith(MODELS_PATH);
    expect(await readModels(returning(Response.json({ models: [] })))).toBeUndefined();
    expect(await readModels(returning(new Error("offline")))).toBeUndefined();
  });

  test("saves the trimmed token with a PUT", async () => {
    const fetcher = returning(new Response(null, { status: 204 }));
    expect(await saveToken(fetcher, "  sk-or-v1-abc \n")).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledWith(TOKEN_PATH, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "sk-or-v1-abc" }),
    });
  });

  test.each([
    ["invalid-token", Response.json({ error: "invalid-token" }, { status: 422 }), "invalid-token"],
    [
      "invalid-request",
      Response.json({ error: "invalid-request" }, { status: 400 }),
      "invalid-token",
    ],
    [
      "upstream-unavailable",
      Response.json({ error: "upstream-unavailable" }, { status: 502 }),
      "unavailable",
    ],
    ["a non-JSON error", new Response("bad gateway", { status: 502 }), "unavailable"],
    ["a network failure", new Error("offline"), "unavailable"],
  ])("explains a failed save on %s", async (_, outcome, problem) => {
    expect(await saveToken(returning(outcome), "sk-or-v1-abc")).toEqual({ ok: false, problem });
  });

  test("removes the token with a DELETE", async () => {
    const fetcher = returning(new Response(null, { status: 204 }));
    expect(await removeToken(fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledWith(TOKEN_PATH, { method: "DELETE" });
    expect(await removeToken(returning(new Response(null, { status: 403 })))).toBe(false);
    expect(await removeToken(returning(new Error("offline")))).toBe(false);
  });
});

const CHAT: ChatRequest = {
  model: "openai/gpt-oss-20b:free",
  messages: [{ role: "user", content: "Hi" }],
};

function sse(...chunks: string[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
}

const delta = (content: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

async function chat(fetcher: Fetcher, signal = new AbortController().signal) {
  const texts: string[] = [];
  const result = await streamChat(fetcher, CHAT, { signal, onText: (text) => texts.push(text) });
  return { result, text: texts.join("") };
}

describe("tutor client: chat", () => {
  test("posts the chat and streams the reply's text", async () => {
    const fetcher = returning(sse(delta("Hel"), delta("lo"), "data: [DONE]\n\n", delta("!")));
    expect(await chat(fetcher)).toEqual({ result: { ok: true }, text: "Hello" });
    expect(fetcher).toHaveBeenCalledWith(CHAT_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(CHAT),
      signal: expect.any(AbortSignal),
    });
  });

  test("ends the reply when the stream closes without [DONE]", async () => {
    expect(await chat(returning(sse(delta("Hi"))))).toEqual({ result: { ok: true }, text: "Hi" });
  });

  test("fails on an error inside the stream, keeping the text before it", async () => {
    const error = `data: ${JSON.stringify({ error: { message: "boom" } })}`;
    expect(await chat(returning(sse(delta("Hi"), error)))).toEqual({
      result: { ok: false, problem: "unavailable" },
      text: "Hi",
    });
  });

  test.each([
    ["a missing key", Response.json({ error: "missing-token" }, { status: 401 }), "missing-token"],
    ["a revoked key", new Response("{}", { status: 401 }), "missing-token"],
    [
      "a model outside the tier",
      Response.json({ error: "model-not-allowed" }, { status: 403 }),
      "model-not-allowed",
    ],
    ["a rate limit", new Response("{}", { status: 429 }), "rate-limited"],
    ["an upstream failure", new Response("bad gateway", { status: 502 }), "unavailable"],
    ["a response without a body", new Response(null, { status: 200 }), "unavailable"],
    ["a network failure", new Error("offline"), "unavailable"],
  ])("explains a failed chat on %s", async (_, outcome, problem) => {
    expect((await chat(returning(outcome))).result).toEqual({ ok: false, problem });
  });

  test("reports an aborted chat", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn<Fetcher>(async () => {
      throw new DOMException("Aborted", "AbortError");
    });
    expect((await chat(fetcher, controller.signal)).result).toEqual({
      ok: false,
      problem: "aborted",
    });
  });
});
