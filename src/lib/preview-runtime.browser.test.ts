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

type FakeMount = { loaded: unknown; root: HTMLElement; unmounted: boolean };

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
  const mounts: FakeMount[] = [];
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
  const env: PreviewRuntimeEnv<unknown> = {
    host,
    elements,
    console: consoleSink,
    formatValue,
    timers,
    executor: {
      load: (code) => modules.get(code)?.() ?? Promise.reject(new Error(`no module ${code}`)),
      mount: (loaded, { root }) => {
        if (loaded instanceof Error) throw loaded;
        const mount: FakeMount = { loaded, root, unmounted: false };
        mounts.push(mount);
        return { unmount: () => void (mount.unmounted = true) };
      },
    },
  };
  startPreviewRuntime(env);

  function send(message: PreviewMessage) {
    if (!listeners.message) throw new Error("runtime did not subscribe to messages");
    listeners.message(message);
  }

  return { env, elements, posted, mounts, modules, nativeLog, timers, send, listeners };
}

describe("startPreviewRuntime", () => {
  test("announces readiness", () => {
    expect(createRuntime().posted).toEqual([{ type: "ready" }]);
  });

  test("mounts what the executor loaded into the root", async () => {
    const runtime = createRuntime();
    runtime.modules.set("app", async () => "app");
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.mounts).toHaveLength(1));
    expect(runtime.mounts[0]).toMatchObject({ loaded: "app", root: runtime.elements.root });
    expect(runtime.elements.error.hidden).toBe(true);
  });

  test("clears the result marker when the next run starts", async () => {
    const runtime = createRuntime();
    runtime.modules.set("app", async () => "app");
    runtime.elements.root.dataset.result = "no-component";
    runtime.send({ type: "run", code: "app" });
    expect(runtime.elements.root.dataset.result).toBeUndefined();
    await vi.waitFor(() => expect(runtime.mounts).toHaveLength(1));
    runtime.elements.root.dataset.result = "no-component";
    runtime.send({ type: "error", message: "SyntaxError" });
    expect(runtime.elements.root.dataset.result).toBeUndefined();
  });

  test("a newer run wins over a slower older one", async () => {
    const runtime = createRuntime();
    runtime.modules.set(
      "old",
      () => new Promise((resolve) => setTimeout(() => resolve("old"), 30)),
    );
    runtime.modules.set("new", async () => "new");
    runtime.send({ type: "run", code: "old" });
    runtime.send({ type: "run", code: "new" });
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(runtime.mounts.map((mount) => mount.loaded)).toEqual(["new"]);
  });

  test("each run clears timers and unmounts the previous run", async () => {
    const runtime = createRuntime();
    runtime.modules.set("app", async () => "app");
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.mounts).toHaveLength(1));
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.mounts).toHaveLength(2));
    expect(runtime.mounts[0]?.unmounted).toBe(true);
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

  test("reports the last run's error and console lines", async () => {
    const runtime = createRuntime();
    runtime.env.console.log("before");
    runtime.send({ type: "error", message: "SyntaxError: nope" });
    runtime.env.console.warn("careful", 1);
    runtime.send({ type: "report" });
    expect(runtime.posted.at(-1)).toEqual({
      type: "report",
      report: { error: "SyntaxError: nope", console: [{ level: "warn", text: "careful 1" }] },
    });

    runtime.modules.set("app", async () => "app");
    runtime.send({ type: "run", code: "app" });
    await vi.waitFor(() => expect(runtime.mounts).toHaveLength(1));
    runtime.send({ type: "report" });
    expect(runtime.posted.at(-1)).toEqual({ type: "report", report: { error: null, console: [] } });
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

    runtime.modules.set("broken", async () => new SyntaxError("cannot mount"));
    runtime.send({ type: "run", code: "broken" });
    await vi.waitFor(() =>
      expect(runtime.elements.error.textContent).toContain("SyntaxError: cannot mount"),
    );

    const thrown = new RangeError("boom");
    thrown.stack = "at somewhere";
    runtime.listeners.error?.(thrown);
    expect(runtime.elements.error.textContent).toBe("RangeError: boom");
  });
});
