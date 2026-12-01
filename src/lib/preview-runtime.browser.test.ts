import * as fc from "fast-check";
import { describe, expect, test, vi } from "vitest";
import type { PreviewEvent, PreviewMessage } from "./preview-protocol";
import {
  createModuleImporter,
  createTimerTracker,
  formatValue,
  type PreviewHost,
  type PreviewRuntimeEnv,
  startPreviewRuntime,
} from "./preview-runtime";

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 20)));
}

describe("createTimerTracker", () => {
  test("property: cleared timers never fire, and scheduling never throws", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("setTimeout", "setInterval", "requestAnimationFrame"), {
          minLength: 1,
          maxLength: 8,
        }),
        async (kinds) => {
          const tracker = createTimerTracker(window);
          const fired = vi.fn<() => void>();
          for (const kind of kinds) {
            if (kind === "requestAnimationFrame") tracker.scoped.requestAnimationFrame(fired);
            else tracker.scoped[kind](fired, 0);
          }
          tracker.clear();
          await nextFrame();
          expect(fired).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 20 },
    );
  });

  test("timers that are not cleared still fire", async () => {
    const tracker = createTimerTracker(window);
    const fired = vi.fn<() => void>();
    tracker.scoped.setTimeout(fired, 0);
    await nextFrame();
    expect(fired).toHaveBeenCalledOnce();
  });
});

describe("createModuleImporter", () => {
  test("imports code from a blob URL with the prelude prepended", async () => {
    const importModule = createModuleImporter(
      (url) => import(/* @vite-ignore */ url),
      "const prefix = 'pre:';",
    );
    const exports = await importModule("export default prefix + 'fix';");
    expect(exports).toMatchObject({ default: "pre:fix" });
  });
});

const App = () => null;
const Old = () => null;
const New = () => null;

type FakeRoot = { container: HTMLElement; rendered: unknown[]; unmounted: boolean };

function createRuntime() {
  const listeners: { message?: (message: PreviewMessage) => void; error?: (e: unknown) => void } =
    {};
  const posted: PreviewEvent[] = [];
  const host: PreviewHost = {
    onMessage: (listener) => (listeners.message = listener),
    onUncaughtError: (listener) => (listeners.error = listener),
    post: (event) => void posted.push(event),
  };
  const elements = {
    root: document.createElement("div"),
    console: document.createElement("div"),
    error: document.createElement("pre"),
  };
  const roots: FakeRoot[] = [];
  const modules = new Map<string, () => Promise<unknown>>();
  const consoleSink = {
    log: vi.fn<Console["log"]>(),
    info: vi.fn<Console["info"]>(),
    warn: vi.fn<Console["warn"]>(),
    error: vi.fn<Console["error"]>(),
    debug: vi.fn<Console["debug"]>(),
  };
  const nativeLog = consoleSink.log;
  const timers = { clear: vi.fn<() => void>() };
  const env: PreviewRuntimeEnv = {
    host,
    elements,
    console: consoleSink,
    createElement: (type) => ({ type }),
    createRoot: (container) => {
      const root: FakeRoot = { container, rendered: [], unmounted: false };
      roots.push(root);
      return {
        render: (children) => void root.rendered.push(children),
        unmount: () => void (root.unmounted = true),
      };
    },
    formatValue,
    timers,
    importModule: (code) => modules.get(code)?.() ?? Promise.reject(new Error(`no module ${code}`)),
  };
  startPreviewRuntime(env);

  function send(message: PreviewMessage) {
    if (!listeners.message) throw new Error("runtime did not subscribe to messages");
    listeners.message(message);
  }

  return { env, elements, posted, roots, modules, nativeLog, timers, send, listeners };
}

describe("startPreviewRuntime", () => {
  test("announces readiness", () => {
    expect(createRuntime().posted).toEqual([{ type: "ready" }]);
  });

  test("renders a default-exported component", async () => {
    const runtime = createRuntime();
    runtime.modules.set("app", async () => ({ default: App }));
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.roots).toHaveLength(1));
    expect(runtime.roots[0]?.rendered).toEqual([{ type: App }]);
    expect(runtime.roots[0]?.container).toBe(runtime.elements.root);
  });

  test("runs modules without a component and renders nothing", async () => {
    const runtime = createRuntime();
    runtime.modules.set("script", async () => ({ value: 1 }));
    runtime.modules.set("data", async () => ({ default: 42 }));
    runtime.send({ type: "run", code: "script" });
    runtime.send({ type: "run", code: "data" });
    await nextFrame();
    expect(runtime.roots).toHaveLength(0);
    expect(runtime.elements.error.hidden).toBe(true);
    expect(runtime.elements.root.dataset.result).toBe("no-component");
  });

  test("clears the no-component marker when the next run starts", async () => {
    const runtime = createRuntime();
    runtime.modules.set("script", async () => ({ value: 1 }));
    runtime.modules.set("app", async () => ({ default: App }));
    runtime.send({ type: "run", code: "script" });
    await vi.waitFor(() => expect(runtime.elements.root.dataset.result).toBe("no-component"));
    runtime.send({ type: "run", code: "app" });
    expect(runtime.elements.root.dataset.result).toBeUndefined();
    await vi.waitFor(() => expect(runtime.roots).toHaveLength(1));
    runtime.send({ type: "error", message: "SyntaxError" });
    expect(runtime.elements.root.dataset.result).toBeUndefined();
  });

  test("a newer run wins over a slower older one", async () => {
    const runtime = createRuntime();
    runtime.modules.set(
      "old",
      () => new Promise((resolve) => setTimeout(() => resolve({ default: Old }), 30)),
    );
    runtime.modules.set("new", async () => ({ default: New }));
    runtime.send({ type: "run", code: "old" });
    runtime.send({ type: "run", code: "new" });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(runtime.roots.map((root) => root.rendered)).toEqual([[{ type: New }]]);
  });

  test("each run clears timers and unmounts the previous component", async () => {
    const runtime = createRuntime();
    runtime.modules.set("app", async () => ({ default: () => null }));
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.roots).toHaveLength(1));
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.roots).toHaveLength(2));
    expect(runtime.roots[0]?.unmounted).toBe(true);
    expect(runtime.timers.clear).toHaveBeenCalledTimes(2);
  });

  test("mirrors console output and reports the line count once per task", async () => {
    const runtime = createRuntime();
    runtime.env.console.log("hello", { a: 1 });
    runtime.env.console.warn("careful");
    await nextFrame();
    expect(runtime.nativeLog).toHaveBeenCalledWith("hello", { a: 1 });
    expect(
      [...runtime.elements.console.children].map((line) => [line.className, line.textContent]),
    ).toEqual([
      ["line log", "hello { a: 1 }"],
      ["line warn", "careful"],
    ]);
    expect(runtime.posted).toEqual([{ type: "ready" }, { type: "console-count", count: 2 }]);
  });

  test("toggles the console panel", () => {
    const runtime = createRuntime();
    runtime.send({ type: "console", visible: true });
    expect(runtime.elements.console.hidden).toBe(false);
    runtime.send({ type: "console", visible: false });
    expect(runtime.elements.console.hidden).toBe(true);
  });

  test("switches the color scheme", () => {
    const runtime = createRuntime();
    const { style } = runtime.elements.root.ownerDocument.documentElement;
    runtime.send({ type: "theme", theme: "dark" });
    expect(style.colorScheme).toBe("dark");
    runtime.send({ type: "theme", theme: "light" });
    expect(style.colorScheme).toBe("light");
    style.colorScheme = "";
  });

  test("shows compile errors, import errors and uncaught errors", async () => {
    const runtime = createRuntime();
    runtime.send({ type: "error", message: "Unexpected token (1:5)" });
    expect(runtime.elements.error.hidden).toBe(false);
    expect(runtime.elements.error.textContent).toBe("Unexpected token (1:5)");

    runtime.send({ type: "run", code: "missing" });
    await vi.waitFor(() =>
      expect(runtime.elements.error.textContent).toContain("no module missing"),
    );

    const thrown = new RangeError("boom");
    thrown.stack = "at somewhere";
    runtime.listeners.error?.(thrown);
    expect(runtime.elements.error.textContent).toBe("RangeError: boom");
  });
});
