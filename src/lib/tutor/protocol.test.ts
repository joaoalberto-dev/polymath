import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { isChatRequest, isTokenShaped, isTokenStatus, isTutorError } from "./protocol";

describe("tutor protocol", () => {
  test("accepts OpenRouter-shaped keys", () => {
    expect(isTokenShaped(`sk-or-v1-${"a1".repeat(32)}`)).toBe(true);
  });

  test("property: a token never holds cookie separators or whitespace", () => {
    fc.assert(
      fc.property(fc.string(), (value) => {
        fc.pre(isTokenShaped(value));
        expect(value).not.toMatch(/[\s;,"\\]/);
      }),
    );
  });

  test("rejects empty, oversized and non-string tokens", () => {
    expect(isTokenShaped("")).toBe(false);
    expect(isTokenShaped("a".repeat(257))).toBe(false);
    expect(isTokenShaped("a; b")).toBe(false);
    expect(isTokenShaped(42)).toBe(false);
  });

  test("validates token status and error bodies", () => {
    expect(isTokenStatus({ configured: true })).toBe(true);
    expect(isTokenStatus({ configured: "yes" })).toBe(false);
    expect(isTokenStatus(null)).toBe(false);
    expect(isTutorError({ error: "invalid-token" })).toBe(true);
    expect(isTutorError({ error: "teapot" })).toBe(false);
  });

  test("validates chat requests", () => {
    const message = { role: "user", content: "Why does my loop never end?" };
    expect(isChatRequest({ model: "openai/gpt-5", messages: [message] })).toBe(true);
    expect(isChatRequest({ model: "", messages: [message] })).toBe(false);
    expect(isChatRequest({ model: "m", messages: [] })).toBe(false);
    expect(isChatRequest({ model: "m", messages: [{ role: "tool", content: "x" }] })).toBe(false);
    expect(isChatRequest({ model: "m", messages: [{ role: "user", content: 1 }] })).toBe(false);
  });
});
