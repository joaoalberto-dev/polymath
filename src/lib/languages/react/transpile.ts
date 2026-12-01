import { transform } from "sucrase";
import type { CompileResult } from "@/lib/languages/language";
import { ESM_CDN, IMPORT_MAP } from "./packages";

export function transpile(source: string): CompileResult {
  try {
    const { code } = transform(source, {
      transforms: ["jsx", "typescript"],
      jsxRuntime: "automatic",
      production: true,
      keepUnusedImports: true,
      filePath: "snippet.tsx",
    });
    return { ok: true, code: rewriteBareImports(code) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

const IMPORT_SPECIFIER = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'./][^"']*)\2/g;

function rewriteBareImports(code: string): string {
  return code.replace(
    IMPORT_SPECIFIER,
    (match, prefix: string, quote: string, specifier: string) => {
      if (specifier in IMPORT_MAP || /^[a-z]+:/i.test(specifier)) return match;
      // Share the preview's React instead of letting esm.sh bundle another copy.
      const url = `${ESM_CDN}/${specifier}?external=react,react-dom`;
      return `${prefix}${quote}${url}${quote}`;
    },
  );
}
