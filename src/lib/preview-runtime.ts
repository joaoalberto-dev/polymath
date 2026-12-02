import type { ConsoleLevel, ConsoleLine, PreviewEvent, PreviewMessage } from "./preview-protocol";

/*
 * Everything exported here runs inside the preview iframe: preview-document serializes each
 * function with toString(). A function must therefore not reference anything outside its own
 * body; it receives its dependencies as parameters.
 */

export type PreviewHost = {
  onMessage: (listener: (message: PreviewMessage) => void) => void;
  onUncaughtError: (listener: (error: unknown) => void) => void;
  post: (event: PreviewEvent) => void;
};

type HostWindow = Pick<Window, "addEventListener" | "parent">;

export function createWindowHost(
  window: HostWindow,
  isMessage: (value: unknown) => value is PreviewMessage,
): PreviewHost {
  return {
    onMessage: (listener) =>
      window.addEventListener("message", (event) => {
        if (event.source === window.parent && isMessage(event.data)) listener(event.data);
      }),
    onUncaughtError: (listener) => {
      window.addEventListener("error", (event) => listener(event.error ?? event.message));
      window.addEventListener("unhandledrejection", (event) => listener(event.reason));
    },
    // The app has an opaque origin from the sandbox's point of view, so "*" is the only target.
    post: (event) => window.parent.postMessage(event, "*"),
  };
}

export type ScopedTimers = Pick<Window, "setTimeout" | "setInterval" | "requestAnimationFrame">;

export type TimerTracker = { scoped: ScopedTimers; clear: () => void };

type TimerGlobals = Pick<
  Window,
  | "setTimeout"
  | "setInterval"
  | "requestAnimationFrame"
  | "clearTimeout"
  | "clearInterval"
  | "cancelAnimationFrame"
>;

export function createTimerTracker(globals: TimerGlobals): TimerTracker {
  const pending = new Set<{ kind: "timeout" | "interval" | "frame"; id: number }>();
  return {
    scoped: {
      setTimeout: (handler, timeout, ...args) => {
        const id = globals.setTimeout(handler, timeout, ...args);
        pending.add({ kind: "timeout", id });
        return id;
      },
      setInterval: (handler, timeout, ...args) => {
        const id = globals.setInterval(handler, timeout, ...args);
        pending.add({ kind: "interval", id });
        return id;
      },
      requestAnimationFrame: (callback) => {
        const id = globals.requestAnimationFrame(callback);
        pending.add({ kind: "frame", id });
        return id;
      },
    },
    clear: () => {
      for (const timer of pending) {
        if (timer.kind === "timeout") globals.clearTimeout(timer.id);
        else if (timer.kind === "interval") globals.clearInterval(timer.id);
        else globals.cancelAnimationFrame(timer.id);
      }
      pending.clear();
    },
  };
}

export function createModuleImporter(
  importUrl: (url: string) => Promise<unknown>,
  prelude: string,
): (code: string) => Promise<unknown> {
  return async (code) => {
    const url = URL.createObjectURL(new Blob([prelude + code], { type: "text/javascript" }));
    try {
      return await importUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
}

export function formatValue(value: unknown, depth = 0, seen = new WeakSet<object>()): string {
  if (typeof value === "string") return depth === 0 ? value : JSON.stringify(value);
  if (typeof value === "function") return `ƒ ${value.name || "anonymous"}()`;
  if (typeof value === "bigint") return `${value}n`;
  if (typeof value === "symbol") return value.toString();
  if (value === null || typeof value !== "object") return String(value);
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (seen.has(value)) return "[Circular]";
  if (depth > 3) return Array.isArray(value) ? "[…]" : "{…}";
  seen.add(value);
  const inner = (item: unknown) => formatValue(item, depth + 1, seen);
  if (Array.isArray(value)) return `[${value.map(inner).join(", ")}]`;
  if (value instanceof Map) {
    const entries = [...value].map(([key, item]) => `${inner(key)} => ${inner(item)}`);
    return `Map(${value.size}) {${entries.join(", ")}}`;
  }
  if (value instanceof Set) return `Set(${value.size}) {${[...value].map(inner).join(", ")}}`;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
  }
  const constructorName: unknown = Object.getPrototypeOf(value)?.constructor?.name;
  const prefix =
    typeof constructorName === "string" && constructorName !== "Object"
      ? `${constructorName} `
      : "";
  const entries = Object.entries(value).map(([key, item]) => `${key}: ${inner(item)}`);
  return `${prefix}{${entries.length > 0 ? ` ${entries.join(", ")} ` : ""}}`;
}

export type RunTarget = { root: HTMLElement; showError: (error: unknown) => void };

export type MountedRun = { unmount: () => void };

/** How a language turns compiled code into a result in the preview. */
export type PreviewExecutor<Loaded> = {
  load: (code: string) => Promise<Loaded>;
  mount: (loaded: Loaded, target: RunTarget) => MountedRun | undefined;
};

export type PreviewRuntimeEnv<Loaded> = {
  host: PreviewHost;
  elements: { root: HTMLElement; console: HTMLElement; error: HTMLElement };
  console: Pick<Console, ConsoleLevel>;
  formatValue: (value: unknown) => string;
  timers: Pick<TimerTracker, "clear">;
  executor: PreviewExecutor<Loaded>;
};

export function startPreviewRuntime<Loaded>(env: PreviewRuntimeEnv<Loaded>): void {
  const { host, elements } = env;
  const levels: readonly ConsoleLevel[] = ["log", "info", "warn", "error", "debug"];
  let run: { id: number; mounted: MountedRun | undefined } = { id: 0, mounted: undefined };
  let countReport: Promise<void> | undefined;
  let lines: ConsoleLine[] = [];

  function reportConsoleCount() {
    countReport ??= Promise.resolve().then(() => {
      countReport = undefined;
      host.post({ type: "console-count", count: elements.console.childElementCount });
    });
  }

  function showError(error: unknown) {
    if (!(error instanceof Error)) elements.error.textContent = String(error);
    else if (error.stack?.startsWith(error.name)) elements.error.textContent = error.stack;
    else elements.error.textContent = `${error.name}: ${error.message}`;
    elements.error.hidden = false;
  }

  function startRun(): number {
    env.timers.clear();
    run.mounted?.unmount();
    run = { id: run.id + 1, mounted: undefined };
    elements.root.replaceChildren();
    delete elements.root.dataset.result;
    elements.console.replaceChildren();
    lines = [];
    elements.error.hidden = true;
    reportConsoleCount();
    return run.id;
  }

  async function execute(code: string) {
    const id = startRun();
    try {
      const loaded = await env.executor.load(code);
      if (id !== run.id) return;
      run = { id, mounted: env.executor.mount(loaded, { root: elements.root, showError }) };
    } catch (error) {
      if (id === run.id) showError(error);
    }
  }
  for (const level of levels) {
    const original = env.console[level].bind(env.console);
    env.console[level] = (...args: unknown[]) => {
      original(...args);
      const line = elements.console.ownerDocument.createElement("div");
      line.className = `line ${level}`;
      line.textContent = args.map((arg) => env.formatValue(arg)).join(" ");
      lines.push({ level, text: line.textContent });
      elements.console.append(line);
      elements.console.scrollTop = elements.console.scrollHeight;
      reportConsoleCount();
    };
  }

  host.onUncaughtError(showError);
  host.onMessage((message) => {
    switch (message.type) {
      case "run":
        void execute(message.code);
        break;
      case "error":
        startRun();
        showError(message.message);
        break;
      case "console":
        elements.console.hidden = !message.visible;
        break;
      case "theme":
        elements.root.ownerDocument.documentElement.style.colorScheme = message.theme;
        break;
      case "report":
        host.post({
          type: "report",
          report: {
            error: elements.error.hidden ? null : elements.error.textContent,
            console: lines,
          },
        });
        break;
    }
  });
  host.post({ type: "ready" });
}
