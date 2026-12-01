import { type KeyValueStorage, readStored, writeStored } from "./storage";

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

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export function loadSnippets(storage: KeyValueStorage): Snippet[] {
  return readStored(storage, STORAGE_KEY, isArray)?.filter(isSnippet) ?? [];
}

export function saveSnippets(storage: KeyValueStorage, snippets: Snippet[]): void {
  writeStored(storage, STORAGE_KEY, snippets);
}
