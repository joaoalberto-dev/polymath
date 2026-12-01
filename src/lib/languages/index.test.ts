import { expect, test } from "vitest";
import { LANGUAGES } from ".";

test("every language is registered under its own id", () => {
  for (const [id, language] of Object.entries(LANGUAGES)) expect(language.id).toBe(id);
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
