import type { Language } from "@/lib/languages/language";
import { buildPreviewDocument, type PreviewOutput } from "@/lib/preview-document";
import {
  COMPILER_FLAGS,
  createCExecutor,
  createLineWriter,
  createWasiRunner,
  SNIPPET_FILE,
} from "./runtime";

const CLANG = "https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/bundle.js";

const WASI_SHIM = "https://cdn.jsdelivr.net/npm/@bjorn3/browser_wasi_shim@0.4.2/dist/index.js";

const TEMPLATE = `#include <stdio.h>

int factorial(int n) {
    return n <= 1 ? 1 : n * factorial(n - 1);
}

int main(void) {
    for (int n = 1; n <= 5; n++) {
        printf("%d! = %d\\n", n, factorial(n));
    }
    return 0;
}
`;

const STYLES = /* css */ `
  body[data-loading] #console:empty::before { content: "Loading the C compiler…"; }
`;

const OUTPUT: PreviewOutput = "console";

export const c: Language = {
  id: "c",
  label: "C",
  fileExtension: ".c",
  editor: { grammar: "c", tabSize: 4, blockOpeners: "{([" },
  template: TEMPLATE,
  output: OUTPUT,
  compile: (source) => ({ ok: true, code: source }),
  previewDocument: buildPreviewDocument({
    output: OUTPUT,
    importMap: {},
    imports: `import { runClang } from ${JSON.stringify(CLANG)};
import * as wasiShim from ${JSON.stringify(WASI_SHIM)};`,
    executor: `(${createCExecutor})({
    toolchain: runClang(undefined, {}, { fetchProgress: () => {} }).then(() => ({
      clang: runClang,
      runWasi: (${createWasiRunner})(wasiShim, ${JSON.stringify(SNIPPET_FILE)}),
    })),
    console,
    setLoading: (loading) => document.body.toggleAttribute("data-loading", loading),
    file: ${JSON.stringify(SNIPPET_FILE)},
    flags: ${JSON.stringify(COMPILER_FLAGS)},
    createLineWriter: ${createLineWriter},
  })`,
    styles: STYLES,
  }),
};
