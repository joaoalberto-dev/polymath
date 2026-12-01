export type SharedSnippet = {
  title: string;
  code: string;
};

function isSharedSnippet(value: unknown): value is SharedSnippet {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.title === "string" && typeof v.code === "string";
}

export function encodeShare({ title, code }: SharedSnippet): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ title, code }));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeShare(hash: string): SharedSnippet | undefined {
  try {
    const binary = atob(hash.replace(/^#/, "").replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return isSharedSnippet(value) ? { title: value.title, code: value.code } : undefined;
  } catch {
    return undefined;
  }
}

export function withHash(href: string, hash: string): string {
  const url = new URL(href);
  url.hash = hash;
  return url.href;
}
