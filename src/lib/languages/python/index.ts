import type { Language } from "@/lib/languages/language";
import { buildPreviewDocument, type PreviewOutput } from "@/lib/preview-document";
import { createPythonExecutor, SNIPPET_FILE, snippetTraceback } from "./runtime";

const PYODIDE_VERSION = "314.0.8";

const PYODIDE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.mjs`;

const TEMPLATE = `def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b


print(list(fibonacci(10)))
`;

const STYLES = /* css */ `
  body[data-loading] #console:empty::before { content: "Loading Python…"; }
`;

const OUTPUT: PreviewOutput = "console";

export const python: Language = {
  id: "python",
  label: "Python",
  fileExtension: ".py",
  editor: { grammar: "python", tabSize: 4, blockOpeners: "{([:" },
  template: TEMPLATE,
  output: OUTPUT,
  compile: (source) => ({ ok: true, code: source }),
  previewDocument: buildPreviewDocument({
    output: OUTPUT,
    importMap: {},
    imports: `import { loadPyodide } from ${JSON.stringify(PYODIDE)};`,
    executor: `(${createPythonExecutor})({
    interpreter: loadPyodide(),
    console,
    setLoading: (loading) => document.body.toggleAttribute("data-loading", loading),
    file: ${JSON.stringify(SNIPPET_FILE)},
    formatError: ${snippetTraceback},
  })`,
    styles: STYLES,
  }),
};
