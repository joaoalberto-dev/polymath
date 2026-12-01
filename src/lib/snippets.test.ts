import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  activeSnippet,
  createCollection,
  createSnippet,
  loadSnippets,
  openSharedSnippet,
  saveSnippets,
  type SnippetAction,
  snippetReducer,
} from "./snippets";
import { LANGUAGES } from "@/lib/languages";
import { memoryStorage } from "@/test/memory-storage";

describe("snippets storage", () => {
  test("round-trips snippets", () => {
    const storage = memoryStorage();
    const snippets = [createSnippet("A", "react", "1"), createSnippet("B", "react", "2")];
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

  test("loads snippets saved before sharing existed as local", () => {
    const { shared: _, ...legacy } = createSnippet("legacy");
    const storage = memoryStorage({ "polymath:snippets": JSON.stringify([legacy]) });
    expect(loadSnippets(storage)).toEqual([{ ...legacy, shared: false }]);
  });

  test("loads snippets saved before languages existed as React", () => {
    const { language: _, ...legacy } = createSnippet("legacy");
    const storage = memoryStorage({ "polymath:snippets": JSON.stringify([legacy]) });
    expect(loadSnippets(storage)).toEqual([{ ...legacy, language: "react" }]);
  });

  test("drops snippets in a language this version does not know", () => {
    const known = createSnippet("known");
    const storage = memoryStorage({
      "polymath:snippets": JSON.stringify([known, { ...known, id: "x", language: "cobol" }]),
    });
    expect(loadSnippets(storage)).toEqual([known]);
  });
});

const languageId = fc.constantFrom(...Object.values(LANGUAGES).map((language) => language.id));
const snippet = fc.record({
  id: fc.constantFrom("a", "b", "c", "d"),
  title: fc.string(),
  language: languageId,
  code: fc.string(),
  updatedAt: fc.nat(),
  shared: fc.boolean(),
});
const knownId = fc.constantFrom("a", "b", "c", "d", "missing");
const action: fc.Arbitrary<SnippetAction> = fc.oneof(
  snippet.map((s) => ({ type: "create" as const, snippet: s })),
  snippet.map((s) => ({ type: "open" as const, snippet: s })),
  knownId.map((id) => ({ type: "select" as const, id })),
  fc.constant({ type: "share" as const }),
  fc.record({ title: fc.string(), code: fc.string() }, { requiredKeys: [] }).map((patch) => ({
    type: "update" as const,
    patch,
    now: 1,
  })),
  fc.tuple(knownId, snippet).map(([id, replacement]) => ({
    type: "delete" as const,
    id,
    replacement,
  })),
);

describe("snippetReducer", () => {
  test("property: the collection is never empty and the active snippet always exists", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(snippet, { selector: (s) => s.id }),
        snippet,
        fc.array(action),
        (stored, fallback, actions) => {
          let state = createCollection(stored, fallback);
          for (const next of actions) {
            state = snippetReducer(state, next);
            expect(state.snippets.length).toBeGreaterThan(0);
            expect(activeSnippet(state).id).toBe(state.activeId);
            expect(new Set(state.snippets.map((s) => s.id)).size).toBe(state.snippets.length);
          }
        },
      ),
    );
  });

  test("create prepends and activates the new snippet", () => {
    const first = createSnippet("First");
    const second = createSnippet("Second");
    const state = snippetReducer(createCollection([first], first), {
      type: "create",
      snippet: second,
    });
    expect(state).toEqual({ snippets: [second, first], activeId: second.id });
  });

  test("update changes only the active snippet", () => {
    const first = createSnippet("First");
    const second = createSnippet("Second");
    const state = snippetReducer(createCollection([first, second], first), {
      type: "update",
      patch: { code: "x" },
      now: 42,
    });
    expect(state.snippets).toEqual([{ ...first, code: "x", updatedAt: 42 }, second]);
  });

  test("share marks only the active snippet as shared", () => {
    const first = createSnippet("First");
    const second = createSnippet("Second");
    const state = snippetReducer(createCollection([first, second], first), { type: "share" });
    expect(state.snippets).toEqual([{ ...first, shared: true }, second]);
  });

  test("open activates a new shared snippet", () => {
    const local = createSnippet("Local");
    const opened = openSharedSnippet({
      title: "Local",
      language: local.language,
      code: local.code,
    });
    const state = snippetReducer(createCollection([local], local), {
      type: "open",
      snippet: opened,
    });
    expect(state).toEqual({ snippets: [opened, local], activeId: opened.id });
  });

  test("property: opening the same shared snippet twice never duplicates it", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(snippet, { selector: (s) => s.id }),
        snippet,
        fc.string(),
        languageId,
        fc.string(),
        (stored, fallback, title, language, code) => {
          const before = createCollection(stored, fallback);
          const open = () =>
            ({ type: "open", snippet: openSharedSnippet({ title, language, code }) }) as const;
          const once = snippetReducer(before, open());
          const twice = snippetReducer(once, open());
          expect(twice).toEqual(once);
          expect(activeSnippet(twice)).toMatchObject({ title, language, code, shared: true });
        },
      ),
    );
  });

  test("open never reuses a shared snippet in another language", () => {
    const shared = openSharedSnippet({ title: "Same", language: "react", code: "same" });
    const opened = openSharedSnippet({ title: "Same", language: "typescript", code: "same" });
    const state = snippetReducer(createCollection([shared], shared), {
      type: "open",
      snippet: opened,
    });
    expect(state).toEqual({ snippets: [opened, shared], activeId: opened.id });
  });

  test("deleting the active snippet activates the first remaining one", () => {
    const first = createSnippet("First");
    const second = createSnippet("Second");
    const collection = snippetReducer(createCollection([first, second], first), {
      type: "select",
      id: second.id,
    });
    const state = snippetReducer(collection, { type: "delete", id: second.id, replacement: first });
    expect(state).toEqual({ snippets: [first], activeId: first.id });
  });

  test("deleting the last snippet replaces it", () => {
    const only = createSnippet("Only");
    const replacement = createSnippet("Replacement");
    const state = snippetReducer(createCollection([only], only), {
      type: "delete",
      id: only.id,
      replacement,
    });
    expect(state).toEqual({ snippets: [replacement], activeId: replacement.id });
  });
});
