import { isPreviewMessage } from "./preview-protocol";
import {
  createModuleImporter,
  createTimerTracker,
  createWindowHost,
  formatValue,
  startPreviewRuntime,
} from "./preview-runtime";

const TIMERS_GLOBAL = "__polymathTimers";

/** Snippets see the tracked timers, so a new run can cancel the old run's timers. No newline, so error line numbers still match the editor. */
const SNIPPET_PRELUDE = `const { setTimeout, setInterval, requestAnimationFrame } = globalThis.${TIMERS_GLOBAL};`;

/** A script expression that imports compiled JavaScript as a module with the tracked timers. */
export const MODULE_IMPORTER = `(${createModuleImporter})((url) => import(url), ${JSON.stringify(SNIPPET_PRELUDE)})`;

/** Where a run's result appears: a rendered view, or the console alone. */
export type PreviewOutput = "view" | "console";

/** What a language adds to the preview document. Scripts run inside the iframe. */
export type PreviewSetup = {
  output: PreviewOutput;
  importMap: Record<string, string>;
  imports: string;
  executor: string;
  styles: string;
};

function bootstrap({ imports, executor }: PreviewSetup): string {
  return /* js */ `
${imports}

const timers = (${createTimerTracker})(window);
globalThis.${TIMERS_GLOBAL} = timers.scoped;

(${startPreviewRuntime})({
  host: (${createWindowHost})(window, ${isPreviewMessage}),
  elements: {
    root: document.getElementById("root"),
    console: document.getElementById("console"),
    error: document.getElementById("error"),
  },
  console,
  formatValue: ${formatValue},
  timers,
  executor: ${executor},
});
`;
}

const STYLES = /* css */ `
  :root {
    color-scheme: light; font-family: ui-sans-serif, system-ui, sans-serif;
    scrollbar-color: light-dark(#e5e5e5, #ffffff1a) transparent; scrollbar-width: thin;
  }
  html, body { margin: 0; height: 100%; }
  body { display: flex; flex-direction: column; background: light-dark(#ffffff, #171717); color: CanvasText; }
  #root { flex: 1; overflow: auto; padding: 24px; }
  #error {
    margin: 16px; padding: 16px; border-radius: 8px;
    background: light-dark(#fef2f2, #2a1215); color: light-dark(#b91c1c, #fca5a5);
    border: 1px solid light-dark(#fecaca, #7f1d1d);
    font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap;
  }
  #console {
    max-height: 40%; overflow: auto; border-top: 1px solid light-dark(#e5e5e5, #262626);
    background: light-dark(#fafafa, #171717);
    font: 12px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  #console:empty::before { content: "No console output"; display: block; padding: 10px 16px; color: light-dark(#a3a3a3, #737373); }
  #console .line {
    padding: 6px 16px; border-bottom: 1px solid light-dark(#f0f0f0, #262626); white-space: pre-wrap;
  }
  #console .warn { background: light-dark(#fffbeb, #2a2210); color: light-dark(#92400e, #fcd34d); }
  #console .error { background: light-dark(#fef2f2, #2a1215); color: light-dark(#b91c1c, #fca5a5); }
  #console .info, #console .debug { color: light-dark(#525252, #a3a3a3); }
  body[data-output="console"] #root { display: none; }
  body[data-output="console"] #console { flex: 1; max-height: none; border-top: 0; }
  [hidden] { display: none !important; }
`;

export function buildPreviewDocument(setup: PreviewSetup): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<script type="importmap">${JSON.stringify({ imports: setup.importMap })}</script>
<style>${STYLES}${setup.styles}</style>
</head>
<body data-output="${setup.output}">
<pre id="error" hidden></pre>
<div id="root"></div>
<div id="console" hidden></div>
<script type="module">${bootstrap(setup)}</script>
</body>
</html>`;
}
