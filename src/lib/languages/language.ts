export type LanguageId = "react";

export type CompileResult = { ok: true; code: string } | { ok: false; error: string };

/** Everything the app needs to edit, compile and run snippets of one language. */
export type Language = {
  id: LanguageId;
  highlight: string;
  template: string;
  compile: (source: string) => CompileResult;
  previewDocument: string;
};
