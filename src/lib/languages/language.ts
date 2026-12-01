import type { PreviewOutput } from "@/lib/preview-document";

export type LanguageId = "react" | "typescript";

export type CompileResult = { ok: true; code: string } | { ok: false; error: string };

/** Everything the app needs to edit, compile and run snippets of one language. */
export type Language = {
  id: LanguageId;
  label: string;
  highlight: string;
  template: string;
  output: PreviewOutput;
  compile: (source: string) => CompileResult;
  previewDocument: string;
};
