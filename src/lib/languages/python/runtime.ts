import type { PreviewExecutor } from "@/lib/preview-runtime";

/*
 * Runs inside the preview iframe: the preview document serializes each function with toString(),
 * so it must not reference anything outside its own body.
 */

type PythonDict = { destroy: () => void };

type StreamOptions = { batched: (output: string) => void };

/** The part of Pyodide's API the executor uses. */
export type PythonInterpreter = {
  setStdout: (options: StreamOptions) => void;
  setStderr: (options: StreamOptions) => void;
  toPy: (value: Record<string, string>) => PythonDict;
  loadPackagesFromImports: (code: string) => Promise<unknown>;
  runPythonAsync: (
    code: string,
    options: { globals: PythonDict; filename: string; dedent: boolean },
  ) => Promise<unknown>;
};

export const SNIPPET_FILE = "snippet.py";

/** Drops the frames of Pyodide's own runner, so a traceback starts at the snippet. */
export function snippetTraceback(message: string, file: string): string {
  const lines = message.trimEnd().split("\n");
  const firstSnippetFrame = lines.findIndex((line) => line.startsWith(`  File "${file}"`));
  const [header] = lines;
  return header === "Traceback (most recent call last):" && firstSnippetFrame > 0
    ? [header, ...lines.slice(firstSnippetFrame)].join("\n")
    : message.trimEnd();
}

export type PythonRun =
  | { status: "done" }
  | { status: "superseded" }
  | { status: "failed"; message: string };

export type PythonExecutorEnv = {
  interpreter: Promise<PythonInterpreter>;
  console: Pick<Console, "log" | "error">;
  setLoading: (loading: boolean) => void;
  file: string;
  formatError: (message: string, file: string) => string;
};

export function createPythonExecutor(env: PythonExecutorEnv): PreviewExecutor<PythonRun> {
  env.setLoading(true);
  const ready = env.interpreter
    .then((python) => {
      python.setStdout({ batched: (output) => env.console.log(output) });
      python.setStderr({ batched: (output) => env.console.error(output) });
      return python;
    })
    .finally(() => env.setLoading(false));
  let latest = 0;

  return {
    load: async (code) => {
      const run = ++latest;
      const python = await ready;
      const globals = python.toPy({ __name__: "__main__" });
      try {
        await python.loadPackagesFromImports(code);
        // Pyodide cannot stop a running program, so a run that is already stale must not start.
        if (run !== latest) return { status: "superseded" };
        await python.runPythonAsync(code, { globals, filename: env.file, dedent: false });
        return { status: "done" };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { status: "failed", message: env.formatError(message, env.file) };
      } finally {
        globals.destroy();
      }
    },
    mount: (run, { showError }) => {
      if (run.status === "failed") showError(run.message);
      return undefined;
    },
  };
}
