import type { Language } from "@/lib/languages/language";
import { compileModule } from "@/lib/compile-module";
import { buildPreviewDocument, MODULE_IMPORTER, type PreviewOutput } from "@/lib/preview-document";
import { IMPORT_MAP } from "./packages";
import { createReactExecutor } from "./runtime";

const TEMPLATE = `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  console.log("render", count);

  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}
`;

const STYLES = /* css */ `
  #root[data-result="no-component"]::before {
    content: "Nothing to render. Export a component as default, or open the console to see logs.";
    color: light-dark(#737373, #a3a3a3); font-size: 13px; line-height: 1.5;
  }
`;

const OUTPUT: PreviewOutput = "view";

export const react: Language = {
  id: "react",
  label: "React",
  fileExtension: ".tsx",
  editor: { grammar: "tsx", tabSize: 2, blockOpeners: "{([" },
  template: TEMPLATE,
  output: OUTPUT,
  compile: (source) =>
    compileModule(source, { jsx: true, importMap: IMPORT_MAP, externals: ["react", "react-dom"] }),
  previewDocument: buildPreviewDocument({
    output: OUTPUT,
    importMap: IMPORT_MAP,
    imports: /* js */ `
import { createElement } from "react";
import { createRoot } from "react-dom/client";`,
    executor: `(${createReactExecutor})({ importModule: ${MODULE_IMPORTER}, createElement, createRoot })`,
    styles: STYLES,
  }),
};
