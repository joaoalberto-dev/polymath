import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { isTokenShaped } from "./protocol";
import { expiredTokenCookie, readTokenCookie, tokenCookie } from "./token-cookie";

const cookieHeaderOf = (setCookie: string) => setCookie.split(";")[0] ?? "";

const token = fc.stringMatching(/^[\w.~+/=-]{1,256}$/);

describe("token cookie", () => {
  test("is HttpOnly, Secure, SameSite=Strict and scoped to the tutor API", () => {
    const cookie = tokenCookie("sk-or-v1-abc");
    expect(cookie).toMatch(/^__Secure-/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("; Secure");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/api/tutor");
  });

  test("property: a saved token reads back from the Cookie header", () => {
    fc.assert(
      fc.property(token, (value) => {
        fc.pre(isTokenShaped(value));
        const header = `theme=dark; ${cookieHeaderOf(tokenCookie(value))}; other=1`;
        expect(readTokenCookie(header)).toBe(value);
      }),
    );
  });

  test("property: reading an arbitrary Cookie header yields a token-shaped value or nothing", () => {
    fc.assert(
      fc.property(fc.string(), (header) => {
        const value = readTokenCookie(header);
        expect(value === undefined || isTokenShaped(value)).toBe(true);
      }),
    );
  });

  test("reads nothing when the cookie is absent or cleared", () => {
    expect(readTokenCookie(null)).toBeUndefined();
    expect(readTokenCookie("theme=dark")).toBeUndefined();
    expect(readTokenCookie(cookieHeaderOf(expiredTokenCookie()))).toBeUndefined();
    expect(expiredTokenCookie()).toContain("Max-Age=0");
  });
});
