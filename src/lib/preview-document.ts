/** React version loaded inside the preview iframe. Kept in sync with the app's React. */
export const REACT_VERSION = "19.3.0";

export const ESM_CDN = "https://esm.sh";

const react = `${ESM_CDN}/react@${REACT_VERSION}`;
const reactDom = `${ESM_CDN}/react-dom@${REACT_VERSION}`;

/** Bare specifiers the preview resolves itself. Everything else is fetched from esm.sh. */
export const IMPORT_MAP: Record<string, string> = {
  react: react,
  "react/jsx-runtime": `${react}/jsx-runtime`,
  "react/jsx-dev-runtime": `${react}/jsx-dev-runtime`,
  "react-dom": `${reactDom}?external=react`,
  "react-dom/client": `${reactDom}/client?external=react`,
};

/** Messages the app sends to the preview iframe. */
export type PreviewMessage =
  | { type: "run"; code: string }
  | { type: "error"; message: string }
  | { type: "console"; visible: boolean };

/** Messages the preview iframe sends to the app. */
export type PreviewEvent = { type: "ready" } | { type: "console-count"; count: number };

/**
 * Runtime inside the sandboxed iframe. It receives compiled modules via postMessage, imports them
 * from a blob URL, renders the default export (if it is a component) and mirrors `console` output.
 */
const RUNTIME = /* js */ `
import { createElement } from "react";
import { createRoot } from "react-dom/client";

const rootEl = document.getElementById("root");
const consoleEl = document.getElementById("console");
const errorEl = document.getElementById("error");

// Timers created by snippets are cleared on every run, so old code stops producing output.
// Only snippet code sees the tracked versions (see SNIPPET_PRELUDE): React's scheduler keeps the
// real globals, because clearing its timers would stall rendering.
const timers = new Set();
window.__polymath = {
  setTimeout: (fn, ms, ...args) => { const id = setTimeout(fn, ms, ...args); timers.add(["t", id]); return id; },
  setInterval: (fn, ms, ...args) => { const id = setInterval(fn, ms, ...args); timers.add(["i", id]); return id; },
  requestAnimationFrame: (fn) => { const id = requestAnimationFrame(fn); timers.add(["r", id]); return id; },
};
function clearTimers() {
  for (const [kind, id] of timers) {
    if (kind === "t") clearTimeout(id);
    else if (kind === "i") clearInterval(id);
    else cancelAnimationFrame(id);
  }
  timers.clear();
}

function format(value, depth = 0, seen = new WeakSet()) {
  if (typeof value === "string") return depth === 0 ? value : JSON.stringify(value);
  if (typeof value === "function") return "ƒ " + (value.name || "anonymous") + "()";
  if (typeof value === "symbol" || typeof value === "bigint") return value.toString() + (typeof value === "bigint" ? "n" : "");
  if (value === null || typeof value !== "object") return String(value);
  if (value instanceof Error) return value.name + ": " + value.message;
  if (seen.has(value)) return "[Circular]";
  if (depth > 3) return Array.isArray(value) ? "[…]" : "{…}";
  seen.add(value);
  if (Array.isArray(value)) return "[" + value.map((v) => format(v, depth + 1, seen)).join(", ") + "]";
  if (value instanceof Map) return "Map(" + value.size + ") {" + [...value].map(([k, v]) => format(k, depth + 1, seen) + " => " + format(v, depth + 1, seen)).join(", ") + "}";
  if (value instanceof Set) return "Set(" + value.size + ") {" + [...value].map((v) => format(v, depth + 1, seen)).join(", ") + "}";
  if (value instanceof Date) return value.toISOString();
  const name = value.constructor && value.constructor !== Object ? value.constructor.name + " " : "";
  const entries = Object.entries(value).map(([k, v]) => k + ": " + format(v, depth + 1, seen));
  return name + "{" + (entries.length ? " " + entries.join(", ") + " " : "") + "}";
}

for (const level of ["log", "info", "warn", "error", "debug"]) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    original(...args);
    const line = document.createElement("div");
    line.className = "line " + level;
    line.textContent = args.map((arg) => format(arg)).join(" ");
    consoleEl.append(line);
    consoleEl.scrollTop = consoleEl.scrollHeight;
    reportConsoleCount();
  };
}

// Many logs can land in one task (e.g. a loop); report the count once per task.
let countScheduled = false;
function reportConsoleCount() {
  if (countScheduled) return;
  countScheduled = true;
  queueMicrotask(() => {
    countScheduled = false;
    window.parent.postMessage({ type: "console-count", count: consoleEl.childElementCount }, "*");
  });
}

function showError(error) {
  errorEl.textContent = error instanceof Error ? (error.stack && !error.stack.startsWith(error.name) ? error.name + ": " + error.message : error.stack || error.message) : String(error);
  errorEl.hidden = false;
}

window.addEventListener("error", (event) => showError(event.error ?? event.message));
window.addEventListener("unhandledrejection", (event) => showError(event.reason));

const SNIPPET_PRELUDE = "const { setTimeout, setInterval, requestAnimationFrame } = window.__polymath;";

let root = null;
let runId = 0;

function reset() {
  clearTimers();
  root?.unmount();
  root = null;
  rootEl.replaceChildren();
  consoleEl.replaceChildren();
  reportConsoleCount();
  errorEl.hidden = true;
}

async function run(code) {
  const id = ++runId;
  // The prelude has no newline, so error line numbers still match the editor.
  const url = URL.createObjectURL(new Blob([SNIPPET_PRELUDE + code], { type: "text/javascript" }));
  reset();
  try {
    const mod = await import(url);
    if (id !== runId) return;
    const App = mod.default;
    if (typeof App === "function") {
      root = createRoot(rootEl, { onUncaughtError: showError });
      root.render(createElement(App));
    }
  } catch (error) {
    if (id === runId) showError(error);
  } finally {
    URL.revokeObjectURL(url);
  }
}

window.addEventListener("message", (event) => {
  if (event.source !== window.parent) return;
  const message = event.data;
  if (message?.type === "run") run(message.code);
  if (message?.type === "error") { runId++; reset(); showError(message.message); }
  if (message?.type === "console") consoleEl.hidden = !message.visible;
});

window.parent.postMessage({ type: "ready" }, "*");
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
<script type="module">${RUNTIME}</script>
</body>
</html>`;
}
