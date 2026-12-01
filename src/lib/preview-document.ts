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
  :root { color-scheme: light; font-family: ui-sans-serif, system-ui, sans-serif; }
  html, body { margin: 0; height: 100%; }
  body { display: flex; flex-direction: column; }
  #root { flex: 1; overflow: auto; padding: 16px; }
  #error {
    margin: 12px; padding: 12px; border-radius: 8px;
    background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca;
    font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap;
  }
  #console {
    max-height: 40%; overflow: auto; border-top: 1px solid #e5e5e5; background: #fafafa;
    font: 12px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  #console:empty::before { content: "No console output"; display: block; padding: 6px 12px; color: #a3a3a3; }
  #console .line { padding: 2px 12px; border-bottom: 1px solid #f0f0f0; white-space: pre-wrap; }
  #console .warn { background: #fffbeb; color: #92400e; }
  #console .error { background: #fef2f2; color: #b91c1c; }
  #console .info, #console .debug { color: #525252; }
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
