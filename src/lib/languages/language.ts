import type { PreviewOutput } from "@/lib/preview-document";

export type LanguageId = "react" | "typescript" | "python" | "c";

export type CompileResult = { ok: true; code: string } | { ok: false; error: string };

export type EditorSettings = {
  grammar: string;
  tabSize: number;
  /** Characters after which Enter indents the new line. */
  blockOpeners: string;
};

/** Everything the app needs to edit, compile and run snippets of one language. */
export type Language = {
  id: LanguageId;
  label: string;
  fileExtension: `.${string}`;
  editor: EditorSettings;
  template: string;
  output: PreviewOutput;
  compile: (source: string) => CompileResult;
  previewDocument: string;
};
