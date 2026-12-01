import type { Language, LanguageId } from "./language";
import { react } from "./react";

export type { Language, LanguageId } from "./language";

export const LANGUAGES = { react } satisfies Record<LanguageId, Language>;

export const DEFAULT_LANGUAGE: Language = LANGUAGES.react;

export function isLanguageId(value: unknown): value is LanguageId {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}
