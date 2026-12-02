import { isTokenShaped } from "./protocol";

/** `__Secure-` makes browsers reject the cookie unless it is set over HTTPS (or localhost). */
const COOKIE_NAME = "__Secure-polymath-openrouter";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const ATTRIBUTES = "Path=/api/tutor; HttpOnly; Secure; SameSite=Strict";

export function readTokenCookie(cookieHeader: string | null): string | undefined {
  for (const pair of (cookieHeader ?? "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator === -1 || pair.slice(0, separator).trim() !== COOKIE_NAME) continue;
    const value = pair.slice(separator + 1).trim();
    return isTokenShaped(value) ? value : undefined;
  }
  return undefined;
}

export function tokenCookie(token: string): string {
  return `${COOKIE_NAME}=${token}; ${ATTRIBUTES}; Max-Age=${ONE_YEAR_SECONDS}`;
}

export function expiredTokenCookie(): string {
  return `${COOKIE_NAME}=; ${ATTRIBUTES}; Max-Age=0`;
}
