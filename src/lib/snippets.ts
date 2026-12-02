import { DEFAULT_LANGUAGE, isLanguageId, LANGUAGES, type LanguageId } from "./languages";
import {
  exerciseOf,
  isLessonEntry,
  type LearnerEntry,
  type LessonEntry,
  startExercise,
} from "./lesson";
import type { SharedSnippet } from "./share";
import { type KeyValueStorage, readStored, writeStored } from "./storage";

export type Snippet = {
  id: string;
  title: string;
  language: LanguageId;
  code: string;
  updatedAt: number;
  shared: boolean;
  lesson: LessonEntry[];
};

const STORAGE_KEY = "polymath:snippets";

export function createSnippet(
  title = "Untitled",
  language: LanguageId = DEFAULT_LANGUAGE.id,
  code = LANGUAGES[language].template,
): Snippet {
  return {
    id: crypto.randomUUID(),
    title,
    language,
    code,
    updatedAt: Date.now(),
    shared: false,
    lesson: [],
  };
}

export function openSharedSnippet({ title, language, code }: SharedSnippet): Snippet {
  return { ...createSnippet(title, language, code), shared: true };
}

/** Snippets saved before sharing existed are local; before languages, React; before the tutor, without a lesson. */
function parseSnippet(value: unknown): Snippet[] {
  if (typeof value !== "object" || value === null) return [];
  const {
    id,
    title,
    language = DEFAULT_LANGUAGE.id,
    code,
    updatedAt,
    shared = false,
    lesson = [],
  } = value as Record<string, unknown>;
  return typeof id === "string" &&
    typeof title === "string" &&
    isLanguageId(language) &&
    typeof code === "string" &&
    typeof updatedAt === "number" &&
    typeof shared === "boolean" &&
    Array.isArray(lesson)
    ? [{ id, title, language, code, updatedAt, shared, lesson: lesson.filter(isLessonEntry) }]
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
  | { type: "delete"; id: string; replacement: Snippet }
  | { type: "learn"; id: string; entry: LearnerEntry; now: number }
  /** A reply cut short (stopped or failed) is kept, but its exercise is not started. */
  | { type: "reply"; id: string; text: string; complete: boolean; now: number };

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

function mapSnippet(
  state: SnippetCollection,
  id: string,
  change: (snippet: Snippet) => Snippet,
): SnippetCollection {
  const [first, ...rest] = state.snippets.map((snippet) =>
    snippet.id === id ? change(snippet) : snippet,
  );
  return first ? { ...state, snippets: [first, ...rest] } : state;
}

const mapActive = (state: SnippetCollection, change: (snippet: Snippet) => Snippet) =>
  mapSnippet(state, state.activeId, change);

function addReply(snippet: Snippet, text: string, complete: boolean): Snippet {
  const reply: LessonEntry = { type: "reply", text };
  const exercise = complete ? exerciseOf(reply) : undefined;
  if (exercise === undefined) return { ...snippet, lesson: [...snippet.lesson, reply] };
  const template = LANGUAGES[snippet.language].template;
  const started = startExercise(snippet.lesson, snippet.code, exercise, template);
  return { ...snippet, code: started.code, lesson: [...started.lesson, reply] };
}

export function snippetReducer(state: SnippetCollection, action: SnippetAction): SnippetCollection {
  switch (action.type) {
    case "create":
      return state.snippets.some((snippet) => snippet.id === action.snippet.id)
        ? state
        : { snippets: [action.snippet, ...state.snippets], activeId: action.snippet.id };
    case "open": {
      const { title, language, code } = action.snippet;
      const existing = state.snippets.find(
        (snippet) =>
          snippet.shared &&
          snippet.title === title &&
          snippet.language === language &&
          snippet.code === code,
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
    case "learn":
      return mapSnippet(state, action.id, (snippet) => ({
        ...snippet,
        lesson: [...snippet.lesson, action.entry],
        updatedAt: action.now,
      }));
    case "reply":
      return action.text
        ? mapSnippet(state, action.id, (snippet) => ({
            ...addReply(snippet, action.text, action.complete),
            updatedAt: action.now,
          }))
        : state;
    case "delete": {
      if (!state.snippets.some((snippet) => snippet.id === action.id)) return state;
      const [first, ...rest] = state.snippets.filter((snippet) => snippet.id !== action.id);
      if (!first) return { snippets: [action.replacement], activeId: action.replacement.id };
      const activeId = action.id === state.activeId ? first.id : state.activeId;
      return { snippets: [first, ...rest], activeId };
    }
  }
}
