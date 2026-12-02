import * as fc from "fast-check";
import { expect, test } from "vitest";
import { isLanguageId, LANGUAGES } from ".";

test("every language is registered under its own id", () => {
  for (const [id, language] of Object.entries(LANGUAGES)) expect(language.id).toBe(id);
});

test("every language has its own file extension", () => {
  const extensions = Object.values(LANGUAGES).map((language) => language.fileExtension);
  expect(new Set(extensions).size).toBe(extensions.length);
});

test("every language's template compiles", () => {
  for (const language of Object.values(LANGUAGES)) {
    expect(language.compile(language.template)).toMatchObject({ ok: true });
  }
});

test("every language ships a preview document that starts the runtime", () => {
  for (const language of Object.values(LANGUAGES)) {
    expect(language.previewDocument).toMatch(/^<!doctype html>/);
    expect(language.previewDocument).toContain("startPreviewRuntime");
  }
});

test("property: only registered languages are language ids", () => {
  fc.assert(
    fc.property(
      fc.oneof(fc.string(), fc.constantFrom("__proto__", "toString", "constructor"), fc.anything()),
      (value) => {
        const registered = Object.values(LANGUAGES).some((language) => language.id === value);
        expect(isLanguageId(value)).toBe(registered);
      },
    ),
  );
  for (const { id } of Object.values(LANGUAGES)) expect(isLanguageId(id)).toBe(true);
});
