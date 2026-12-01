import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { compileModule, type ModuleOptions } from "./compile-module";

const options: ModuleOptions = {
  jsx: false,
  importMap: { mapped: "https://cdn.dev/mapped.js", "mapped/sub": "https://cdn.dev/sub.js" },
  externals: ["shared", "other"],
};
const packageName = fc
  .stringMatching(/^(@[a-z][a-z0-9-]{0,8}\/)?[a-z][a-z0-9-]{0,12}(\/[a-z][a-z0-9-]{0,8})?$/)
  .filter((name) => !Object.hasOwn(options.importMap, name));
const binding = fc.stringMatching(/^[A-Z][A-Za-z]{0,8}$/);

describe("compileModule", () => {
  test("strips TypeScript types", () => {
    const result = compileModule("const n: number = <number>1; type A = { a: string };", options);
    expect(result).toEqual({ ok: true, code: expect.not.stringContaining("number") });
  });

  test("compiles JSX only when asked to", () => {
    const source = "export default function App() { return <h1>Hi</h1>; }";
    const result = compileModule(source, { ...options, jsx: true });
    expect(result).toEqual({ ok: true, code: expect.stringContaining("react/jsx-runtime") });
    expect(result.ok && result.code).not.toContain("<h1>");
    expect(compileModule(source, options)).toMatchObject({ ok: false });
  });

  test("rewrites other bare imports to esm.sh with the externals", () => {
    const result = compileModule(
      'import confetti from "canvas-confetti"; import("lodash/sum");',
      options,
    );
    expect(result.ok && result.code).toContain(
      'from "https://esm.sh/canvas-confetti?external=shared,other"',
    );
    expect(result.ok && result.code).toContain('import("https://esm.sh/lodash/sum?external=');
  });

  test("adds no query when there are no externals", () => {
    const result = compileModule('import sum from "lodash/sum";', { ...options, externals: [] });
    expect(result.ok && result.code).toContain('from "https://esm.sh/lodash/sum"');
  });

  test("leaves relative and URL imports alone", () => {
    const result = compileModule(
      'import a from "./a"; import b from "https://x.dev/b.js";',
      options,
    );
    expect(result.ok && result.code).toContain('"./a"');
    expect(result.ok && result.code).toContain('"https://x.dev/b.js"');
  });

  test("reports syntax errors instead of throwing", () => {
    const result = compileModule("const = ;", options);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/\(1:\d+\)/);
  });

  test("property: unused imports are kept and resolved through esm.sh", () => {
    fc.assert(
      fc.property(packageName, binding, (name, local) => {
        const result = compileModule(`import ${local} from "${name}";`, options);
        expect(result).toEqual({
          ok: true,
          code: expect.stringContaining(`"https://esm.sh/${name}?external=shared,other"`),
        });
      }),
    );
  });

  test("property: import-map specifiers are never rewritten", () => {
    fc.assert(
      fc.property(fc.constantFrom(...Object.keys(options.importMap)), binding, (name, local) => {
        const result = compileModule(`import * as ${local} from "${name}";`, options);
        expect(result).toEqual({ ok: true, code: expect.stringContaining(`from "${name}"`) });
      }),
    );
  });
});
