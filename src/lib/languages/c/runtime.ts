import type { PreviewExecutor } from "@/lib/preview-runtime";

/*
 * Runs inside the preview iframe: the preview document serializes each function with toString(),
 * so it must not reference anything outside its own body.
 */

type Tree = { [name: string]: Tree | string | Uint8Array };

type ByteStream = (bytes: Uint8Array | null) => void;

/** The part of YoWASP Clang's API the executor uses. */
export type Clang = (
  args: string[],
  files: Tree,
  options: { stdout: ByteStream | null; stderr: ByteStream; decodeASCII: boolean },
) => Promise<Tree>;

export type ProgramStreams = {
  stdout: (bytes: Uint8Array) => void;
  stderr: (bytes: Uint8Array) => void;
};

/** Runs a WASI program and resolves with its exit code. */
export type WasiRunner = (program: Uint8Array, streams: ProgramStreams) => Promise<number>;

type WasiInstance = Pick<WebAssembly.Instance, "exports">;

/** The part of @bjorn3/browser_wasi_shim the runner uses. */
export type WasiShim = {
  WASI: new (
    args: string[],
    env: string[],
    fds: unknown[],
  ) => { wasiImport: WebAssembly.ModuleImports; start: (instance: WasiInstance) => number };
  File: new (data: Uint8Array) => unknown;
  OpenFile: new (file: unknown) => unknown;
  ConsoleStdout: new (write: (bytes: Uint8Array) => void) => unknown;
};

export const SNIPPET_FILE = "snippet.c";

export const COMPILER_FLAGS = ["-O1", "-Wall"];

export function createWasiRunner(shim: WasiShim, name: string): WasiRunner {
  return async (program, streams) => {
    const stdin = new shim.OpenFile(new shim.File(new Uint8Array()));
    const fds = [
      stdin,
      new shim.ConsoleStdout(streams.stdout),
      new shim.ConsoleStdout(streams.stderr),
    ];
    const wasi = new shim.WASI([name], [], fds);
    const { instance } = await WebAssembly.instantiate(new Uint8Array(program), {
      wasi_snapshot_preview1: wasi.wasiImport,
    });
    return wasi.start(instance);
  };
}

export type LineWriter = { write: (bytes: Uint8Array) => void; flush: () => void };

/** Emits each complete UTF-8 line; flush emits what is left after the last newline. */
export function createLineWriter(emit: (line: string) => void): LineWriter {
  const decoder = new TextDecoder();
  let pending = "";
  return {
    write: (bytes) => {
      const lines = (pending + decoder.decode(bytes, { stream: true })).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) emit(line);
    },
    flush: () => {
      const rest = pending + decoder.decode();
      pending = "";
      if (rest !== "") emit(rest);
    },
  };
}

export type CRun =
  | { status: "done" }
  | { status: "superseded" }
  | { status: "failed"; error: unknown };

export type CToolchain = { clang: Clang; runWasi: WasiRunner };

export type CExecutorEnv = {
  toolchain: Promise<CToolchain>;
  console: Pick<Console, "log" | "warn" | "error">;
  setLoading: (loading: boolean) => void;
  file: string;
  flags: string[];
  createLineWriter: (emit: (line: string) => void) => LineWriter;
};

export function createCExecutor(env: CExecutorEnv): PreviewExecutor<CRun> {
  env.setLoading(true);
  const ready = env.toolchain.finally(() => env.setLoading(false));
  const binary = "snippet.wasm";
  let latest = 0;

  async function compile(clang: Clang, code: string) {
    const diagnostics: string[] = [];
    const stderr = env.createLineWriter((line) => diagnostics.push(line));
    const write: ByteStream = (bytes) => bytes && stderr.write(bytes);
    try {
      const files = await clang(
        ["clang", ...env.flags, env.file, "-o", binary],
        { [env.file]: code },
        { stdout: null, stderr: write, decodeASCII: false },
      );
      stderr.flush();
      const program = files[binary];
      return program instanceof Uint8Array
        ? { ok: true as const, program, warnings: diagnostics.join("\n") }
        : { ok: false as const, error: `clang produced no ${binary}` };
    } catch (error) {
      stderr.flush();
      return { ok: false as const, error: diagnostics.length > 0 ? diagnostics.join("\n") : error };
    }
  }

  return {
    load: async (code) => {
      const run = ++latest;
      const { clang, runWasi } = await ready;
      const compiled = await compile(clang, code);
      // A compiled program runs to completion and cannot be stopped, so a stale one must not start.
      if (run !== latest) return { status: "superseded" };
      if (!compiled.ok) return { status: "failed", error: compiled.error };
      if (compiled.warnings !== "") env.console.warn(compiled.warnings);

      const stdout = env.createLineWriter((line) => env.console.log(line));
      const stderr = env.createLineWriter((line) => env.console.error(line));
      try {
        const exitCode = await runWasi(compiled.program, {
          stdout: stdout.write,
          stderr: stderr.write,
        });
        return exitCode === 0
          ? { status: "done" }
          : { status: "failed", error: `Program exited with code ${exitCode}` };
      } catch (error) {
        return { status: "failed", error };
      } finally {
        stdout.flush();
        stderr.flush();
      }
    },
    mount: (run, { showError }) => {
      if (run.status === "failed") showError(run.error);
      return undefined;
    },
  };
}
