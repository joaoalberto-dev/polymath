import type { Language, LanguageId } from "./language";
import { c } from "./c";
import { python } from "./python";
import { react } from "./react";
import { typescript } from "./typescript";

export type { EditorSettings, Language, LanguageId } from "./language";

export const LANGUAGES = { react, typescript, python, c } satisfies Record<LanguageId, Language>;

export const DEFAULT_LANGUAGE: Language = LANGUAGES.react;

export function isLanguageId(value: unknown): value is LanguageId {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}
