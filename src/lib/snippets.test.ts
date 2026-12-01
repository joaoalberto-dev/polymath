import { describe, expect, test } from "vitest";
import { createSnippet, loadSnippets, saveSnippets } from "./snippets";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("snippets storage", () => {
  test("round-trips snippets", () => {
    const storage = memoryStorage();
    const snippets = [createSnippet("A", "1"), createSnippet("B", "2")];
    saveSnippets(storage, snippets);
    expect(loadSnippets(storage)).toEqual(snippets);
  });

  test("returns an empty list when nothing is stored", () => {
    expect(loadSnippets(memoryStorage())).toEqual([]);
  });

  test("ignores corrupt data and invalid entries", () => {
    expect(loadSnippets(memoryStorage({ "polymath:snippets": "{not json" }))).toEqual([]);
    const valid = createSnippet("ok");
    const storage = memoryStorage({
      "polymath:snippets": JSON.stringify([valid, { id: 1 }, null]),
    });
    expect(loadSnippets(storage)).toEqual([valid]);
  });
});
