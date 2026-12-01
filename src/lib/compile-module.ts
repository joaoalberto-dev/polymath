import { transform } from "sucrase";
import type { CompileResult } from "@/lib/languages/language";

export const ESM_CDN = "https://esm.sh";

export type ModuleOptions = {
  jsx: boolean;
  /** Specifiers the preview's import map resolves; they are left as written. */
  importMap: Readonly<Record<string, string>>;
  /** Packages esm.sh must not bundle, so every import shares the preview's copy. */
  externals: readonly string[];
};

/** Compiles TypeScript (and optionally JSX) to an ES module whose bare imports load from esm.sh. */
export function compileModule(source: string, options: ModuleOptions): CompileResult {
  try {
    const { code } = transform(source, {
      transforms: options.jsx ? ["jsx", "typescript"] : ["typescript"],
      jsxRuntime: "automatic",
      production: true,
      keepUnusedImports: true,
      filePath: options.jsx ? "snippet.tsx" : "snippet.ts",
    });
    return { ok: true, code: rewriteBareImports(code, options) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

const IMPORT_SPECIFIER = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'./][^"']*)\2/g;

function rewriteBareImports(code: string, { importMap, externals }: ModuleOptions): string {
  const query = externals.length > 0 ? `?external=${externals.join(",")}` : "";
  return code.replace(
    IMPORT_SPECIFIER,
    (match, prefix: string, quote: string, specifier: string) => {
      if (Object.hasOwn(importMap, specifier) || /^[a-z]+:/i.test(specifier)) return match;
      return `${prefix}${quote}${ESM_CDN}/${specifier}${query}${quote}`;
    },
  );
}
