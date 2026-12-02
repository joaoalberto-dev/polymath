import { type Fetcher, isTokenStatus, isTutorError, TOKEN_PATH } from "./protocol";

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
