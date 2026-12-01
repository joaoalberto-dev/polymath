import { transform } from "sucrase";
import { ESM_CDN, IMPORT_MAP } from "./preview-document";

export type TranspileResult = { ok: true; code: string } | { ok: false; error: string };

export function transpile(source: string): TranspileResult {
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
