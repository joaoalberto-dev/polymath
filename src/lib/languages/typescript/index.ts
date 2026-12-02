import type { Language } from "@/lib/languages/language";
import { compileModule } from "@/lib/compile-module";
import { buildPreviewDocument, MODULE_IMPORTER, type PreviewOutput } from "@/lib/preview-document";
import { createScriptExecutor } from "./runtime";

const TEMPLATE = `type Point = { x: number; y: number };

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

console.log(distance({ x: 0, y: 0 }, { x: 3, y: 4 }));
`;

const OUTPUT: PreviewOutput = "console";

export const typescript: Language = {
  id: "typescript",
  label: "TypeScript",
  fileExtension: ".ts",
  editor: { grammar: "ts", tabSize: 2, blockOpeners: "{([" },
  template: TEMPLATE,
  output: OUTPUT,
  compile: (source) => compileModule(source, { jsx: false, importMap: {}, externals: [] }),
  previewDocument: buildPreviewDocument({
    output: OUTPUT,
    importMap: {},
    imports: "",
    executor: `(${createScriptExecutor})(${MODULE_IMPORTER})`,
    styles: "",
  }),
};
