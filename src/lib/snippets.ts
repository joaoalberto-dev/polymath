export type Snippet = {
  id: string;
  title: string;
  code: string;
  updatedAt: number;
};

const STORAGE_KEY = "polymath:snippets";

export const DEFAULT_CODE = `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  console.log("render", count);

  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}
`;

export function createSnippet(title = "Untitled", code = DEFAULT_CODE): Snippet {
  return { id: crypto.randomUUID(), title, code, updatedAt: Date.now() };
}

function isSnippet(value: unknown): value is Snippet {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.title === "string" &&
    typeof v.code === "string" &&
    typeof v.updatedAt === "number"
  );
}

export function loadSnippets(storage: Pick<Storage, "getItem">): Snippet[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isSnippet) : [];
  } catch {
    return [];
  }
}

export function saveSnippets(storage: Pick<Storage, "setItem">, snippets: Snippet[]): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  } catch {
    // Storage full or unavailable: keep working in memory.
  }
}
