import type { SharedSnippet } from "./share";
import { type KeyValueStorage, readStored, writeStored } from "./storage";

export type Snippet = {
  id: string;
  title: string;
  code: string;
  updatedAt: number;
  shared: boolean;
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
  return { id: crypto.randomUUID(), title, code, updatedAt: Date.now(), shared: false };
}

export function openSharedSnippet({ title, code }: SharedSnippet): Snippet {
  return { ...createSnippet(title, code), shared: true };
}

function parseSnippet(value: unknown): Snippet[] {
  if (typeof value !== "object" || value === null) return [];
  const { id, title, code, updatedAt, shared = false } = value as Record<string, unknown>;
  return typeof id === "string" &&
    typeof title === "string" &&
    typeof code === "string" &&
    typeof updatedAt === "number" &&
    typeof shared === "boolean"
    ? [{ id, title, code, updatedAt, shared }]
    : [];
}

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export function loadSnippets(storage: KeyValueStorage): Snippet[] {
  return readStored(storage, STORAGE_KEY, isArray)?.flatMap(parseSnippet) ?? [];
}

export function saveSnippets(storage: KeyValueStorage, snippets: readonly Snippet[]): void {
  writeStored(storage, STORAGE_KEY, snippets);
}

export type SnippetCollection = {
  snippets: readonly [Snippet, ...Snippet[]];
  activeId: string;
};

export type SnippetAction =
  | { type: "create"; snippet: Snippet }
  | { type: "open"; snippet: Snippet }
  | { type: "select"; id: string }
  | { type: "share" }
  | { type: "update"; patch: Partial<Pick<Snippet, "title" | "code">>; now: number }
  | { type: "delete"; id: string; replacement: Snippet };

export function createCollection(stored: readonly Snippet[], fallback: Snippet): SnippetCollection {
  const [first, ...rest] = stored;
  return first
    ? { snippets: [first, ...rest], activeId: first.id }
    : { snippets: [fallback], activeId: fallback.id };
}

export function activeSnippet({ snippets, activeId }: SnippetCollection): Snippet {
  const active = snippets.find((snippet) => snippet.id === activeId);
  if (!active) throw new Error(`Active snippet ${activeId} is not in the collection`);
  return active;
}

function mapActive(
  state: SnippetCollection,
  change: (snippet: Snippet) => Snippet,
): SnippetCollection {
  const [first, ...rest] = state.snippets.map((snippet) =>
    snippet.id === state.activeId ? change(snippet) : snippet,
  );
  return first ? { ...state, snippets: [first, ...rest] } : state;
}

export function snippetReducer(state: SnippetCollection, action: SnippetAction): SnippetCollection {
  switch (action.type) {
    case "create":
      return state.snippets.some((snippet) => snippet.id === action.snippet.id)
        ? state
        : { snippets: [action.snippet, ...state.snippets], activeId: action.snippet.id };
    case "open": {
      const { title, code } = action.snippet;
      const existing = state.snippets.find(
        (snippet) => snippet.shared && snippet.title === title && snippet.code === code,
      );
      return existing
        ? { ...state, activeId: existing.id }
        : snippetReducer(state, { type: "create", snippet: action.snippet });
    }
    case "select":
      return state.snippets.some((snippet) => snippet.id === action.id)
        ? { ...state, activeId: action.id }
        : state;
    case "update":
      return mapActive(state, (snippet) => ({
        ...snippet,
        ...action.patch,
        updatedAt: action.now,
      }));
    case "share":
      return mapActive(state, (snippet) => ({ ...snippet, shared: true }));
    case "delete": {
      if (!state.snippets.some((snippet) => snippet.id === action.id)) return state;
      const [first, ...rest] = state.snippets.filter((snippet) => snippet.id !== action.id);
      if (!first) return { snippets: [action.replacement], activeId: action.replacement.id };
      const activeId = action.id === state.activeId ? first.id : state.activeId;
      return { snippets: [first, ...rest], activeId };
    }
  }
}
