import { isPreviewMessage } from "./preview-protocol";
import {
  createModuleImporter,
  createTimerTracker,
  createWindowHost,
  formatValue,
  startPreviewRuntime,
} from "./preview-runtime";

export const REACT_VERSION = "19.3.0";

export const ESM_CDN = "https://esm.sh";

const react = `${ESM_CDN}/react@${REACT_VERSION}`;
const reactDom = `${ESM_CDN}/react-dom@${REACT_VERSION}`;

export const IMPORT_MAP: Record<string, string> = {
  react: react,
  "react/jsx-runtime": `${react}/jsx-runtime`,
  "react/jsx-dev-runtime": `${react}/jsx-dev-runtime`,
  "react-dom": `${reactDom}?external=react`,
  "react-dom/client": `${reactDom}/client?external=react`,
};

const TIMERS_GLOBAL = "__polymathTimers";

/** Snippets see the tracked timers, so a new run can cancel the old run's timers. No newline, so error line numbers still match the editor. */
const SNIPPET_PRELUDE = `const { setTimeout, setInterval, requestAnimationFrame } = globalThis.${TIMERS_GLOBAL};`;

const BOOTSTRAP = /* js */ `
import { createElement } from "react";
import { createRoot } from "react-dom/client";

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
  createElement,
  createRoot,
  formatValue: ${formatValue},
  timers,
  importModule: (${createModuleImporter})((url) => import(url), ${JSON.stringify(SNIPPET_PRELUDE)}),
});
`;

const STYLES = /* css */ `
  :root {
    color-scheme: light; font-family: ui-sans-serif, system-ui, sans-serif;
    scrollbar-color: light-dark(#e5e5e5, #ffffff1a) transparent; scrollbar-width: thin;
  }
  html, body { margin: 0; height: 100%; }
  body { display: flex; flex-direction: column; background: light-dark(#ffffff, #171717); color: CanvasText; }
  #root { flex: 1; overflow: auto; padding: 24px; }
  #root[data-result="no-component"]::before {
    content: "Nothing to render. Export a component as default, or open the console to see logs.";
    color: light-dark(#737373, #a3a3a3); font-size: 13px; line-height: 1.5;
  }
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
  [hidden] { display: none !important; }
`;

export function buildPreviewDocument(): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<script type="importmap">${JSON.stringify({ imports: IMPORT_MAP })}</script>
<style>${STYLES}</style>
</head>
<body>
<pre id="error" hidden></pre>
<div id="root"></div>
<div id="console" hidden></div>
<script type="module">${BOOTSTRAP}</script>
</body>
</html>`;
}
