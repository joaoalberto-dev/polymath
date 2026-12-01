import { DEFAULT_LANGUAGE, isLanguageId, type LanguageId } from "./languages";

export type SharedSnippet = {
  title: string;
  language: LanguageId;
  code: string;
};

/** Links shared before snippets had a language are React snippets. */
function parseSharedSnippet(value: unknown): SharedSnippet | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { title, language = DEFAULT_LANGUAGE.id, code } = value as Record<string, unknown>;
  return typeof title === "string" && isLanguageId(language) && typeof code === "string"
    ? { title, language, code }
    : undefined;
}

export function encodeShare({ title, language, code }: SharedSnippet): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ title, language, code }));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeShare(hash: string): SharedSnippet | undefined {
  try {
    const binary = atob(hash.replace(/^#/, "").replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return parseSharedSnippet(value);
  } catch {
    return undefined;
  }
}

export function withHash(href: string, hash: string): string {
  const url = new URL(href);
  url.hash = hash;
  return url.href;
}
