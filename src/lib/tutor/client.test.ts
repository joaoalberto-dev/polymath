import { describe, expect, test, vi } from "vitest";
import { readTokenStatus, removeToken, saveToken } from "./client";
import { type Fetcher, TOKEN_PATH } from "./protocol";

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
