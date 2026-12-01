import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { IMPORT_MAP } from "./preview-document";
import { transpile } from "./transpile";

const packageName = fc
  .stringMatching(/^(@[a-z][a-z0-9-]{0,8}\/)?[a-z][a-z0-9-]{0,12}(\/[a-z][a-z0-9-]{0,8})?$/)
  .filter((name) => !(name in IMPORT_MAP));
const binding = fc.stringMatching(/^[A-Z][A-Za-z]{0,8}$/);

describe("transpile", () => {
  test("compiles JSX with the automatic runtime", () => {
    const result = transpile("export default function App() { return <h1>Hi</h1>; }");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.code).toContain('from "react/jsx-runtime"');
    expect(result.code).not.toContain("<h1>");
  });

  test("strips TypeScript types", () => {
    const result = transpile("const n: number = 1; type A = { a: string };");
    expect(result).toEqual({ ok: true, code: expect.not.stringContaining("number") });
  });

  test("keeps React imports for the import map", () => {
    const result = transpile('import { useState } from "react";');
    expect(result.ok && result.code).toContain('from "react"');
  });

  test("rewrites other bare imports to esm.sh", () => {
    const result = transpile('import confetti from "canvas-confetti"; import("lodash/sum");');
    expect(result.ok && result.code).toContain(
      'from "https://esm.sh/canvas-confetti?external=react,react-dom',
    );
    expect(result.ok && result.code).toContain('import("https://esm.sh/lodash/sum?external=');
  });

  test("leaves relative and URL imports alone", () => {
    const result = transpile('import a from "./a"; import b from "https://x.dev/b.js";');
    expect(result.ok && result.code).toContain('"./a"');
    expect(result.ok && result.code).toContain('"https://x.dev/b.js"');
  });

  test("reports syntax errors instead of throwing", () => {
    const result = transpile("const = ;");
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/\(1:\d+\)/);
  });

  test("property: unused imports are kept and resolved through esm.sh", () => {
    fc.assert(
      fc.property(packageName, binding, (name, local) => {
        const result = transpile(`import ${local} from "${name}";`);
        expect(result).toEqual({
          ok: true,
          code: expect.stringContaining(`"https://esm.sh/${name}?external=react,react-dom"`),
        });
      }),
    );
  });

  test("property: import-map specifiers are never rewritten", () => {
    fc.assert(
      fc.property(fc.constantFrom(...Object.keys(IMPORT_MAP)), binding, (name, local) => {
        const result = transpile(`import * as ${local} from "${name}";`);
        expect(result).toEqual({ ok: true, code: expect.stringContaining(`from "${name}"`) });
      }),
    );
  });
});
