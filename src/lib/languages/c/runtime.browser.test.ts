import { describe, expect, test, vi } from "vitest";
import {
  type Clang,
  createCExecutor,
  createLineWriter,
  createWasiRunner,
  type ProgramStreams,
  type WasiRunner,
  type WasiShim,
} from "./runtime";

const EMPTY_WASM_MODULE = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

const bytes = (text: string) => new TextEncoder().encode(text);

function createExecutor(toolchain: { clang: Clang; runWasi: WasiRunner }) {
  const console = {
    log: vi.fn<Console["log"]>(),
    warn: vi.fn<Console["warn"]>(),
    error: vi.fn<Console["error"]>(),
  };
  const setLoading = vi.fn<(loading: boolean) => void>();
  const executor = createCExecutor({
    toolchain: Promise.resolve(toolchain),
    console,
    setLoading,
    file: "snippet.c",
    flags: ["-O1"],
    createLineWriter,
  });
  const target = { root: document.createElement("div"), showError: vi.fn<(e: unknown) => void>() };
  return { executor, console, setLoading, target };
}

const compiles: Clang = async (_args, files, { stderr }) => {
  stderr(bytes("snippet.c:1:1: warning: unused\n  1 | x\n"));
  stderr(null);
  return { ...files, "snippet.wasm": EMPTY_WASM_MODULE };
};

describe("createCExecutor", () => {
  test("shows loading until the toolchain is ready", async () => {
    const { executor, setLoading } = createExecutor({
      clang: compiles,
      runWasi: async () => 0,
    });
    expect(setLoading.mock.calls).toEqual([[true]]);
    await executor.load("");
    expect(setLoading.mock.calls).toEqual([[true], [false]]);
  });

  test("compiles the snippet with the flags and runs the program it produced", async () => {
    const clang = vi.fn<Clang>(compiles);
    const runWasi = vi.fn<WasiRunner>(async (_program, { stdout, stderr }: ProgramStreams) => {
      stdout(bytes("hello\nwor"));
      stderr(bytes("oops\n"));
      stdout(bytes("ld"));
      return 0;
    });
    const { executor, console, target } = createExecutor({ clang, runWasi });
    const run = await executor.load("int main(void) {}");
    expect(run).toEqual({ status: "done" });
    expect(executor.mount(run, target)).toBeUndefined();
    expect(clang).toHaveBeenCalledWith(
      ["clang", "-O1", "snippet.c", "-o", "snippet.wasm"],
      { "snippet.c": "int main(void) {}" },
      expect.objectContaining({ stdout: null, decodeASCII: false }),
    );
    expect(runWasi).toHaveBeenCalledWith(EMPTY_WASM_MODULE, expect.anything());
    expect(console.warn.mock.calls).toEqual([["snippet.c:1:1: warning: unused\n  1 | x"]]);
    expect(console.log.mock.calls).toEqual([["hello"], ["world"]]);
    expect(console.error.mock.calls).toEqual([["oops"]]);
    expect(target.showError).not.toHaveBeenCalled();
  });

  test("shows clang's diagnostics when the snippet does not compile", async () => {
    const runWasi = vi.fn<WasiRunner>();
    const { executor, target } = createExecutor({
      clang: async (_args, _files, { stderr }) => {
        stderr(
          bytes("snippet.c:1:20: error: use of undeclared identifier 'y'\n1 error generated.\n"),
        );
        throw new Error("exit 1");
      },
      runWasi,
    });
    executor.mount(await executor.load("int main(){ return y; }"), target);
    expect(target.showError).toHaveBeenCalledWith(
      "snippet.c:1:20: error: use of undeclared identifier 'y'\n1 error generated.",
    );
    expect(runWasi).not.toHaveBeenCalled();
  });

  test("fails with clang's own error when it prints no diagnostics", async () => {
    const crash = new Error("out of memory");
    const { executor } = createExecutor({
      clang: () => Promise.reject(crash),
      runWasi: async () => 0,
    });
    expect(await executor.load("")).toEqual({ status: "failed", error: crash });
  });

  test("fails when clang produces no program", async () => {
    const { executor } = createExecutor({
      clang: async (_args, files) => files,
      runWasi: async () => 0,
    });
    expect(await executor.load("")).toEqual({
      status: "failed",
      error: "clang produced no snippet.wasm",
    });
  });

  test("fails a program that exits with a non-zero code or traps", async () => {
    const trap = new WebAssembly.RuntimeError("unreachable");
    const exits = createExecutor({ clang: compiles, runWasi: async () => 3 });
    expect(await exits.executor.load("")).toEqual({
      status: "failed",
      error: "Program exited with code 3",
    });
    const traps = createExecutor({ clang: compiles, runWasi: () => Promise.reject(trap) });
    const run = await traps.executor.load("");
    traps.executor.mount(run, traps.target);
    expect(traps.target.showError).toHaveBeenCalledWith(trap);
  });

  test("never starts a program that a newer run superseded while it compiled", async () => {
    let finishFirst = () => {};
    const ran: Uint8Array[] = [];
    const first = new Uint8Array([1]);
    const second = new Uint8Array([2]);
    const clang = vi.fn<Clang>(async (_args, files) => {
      if (files["snippet.c"] === "first") {
        await new Promise<void>((resolve) => (finishFirst = resolve));
        return { "snippet.wasm": first };
      }
      return { "snippet.wasm": second };
    });
    const { executor } = createExecutor({
      clang,
      runWasi: async (program) => {
        ran.push(program);
        return 0;
      },
    });
    const old = executor.load("first");
    await vi.waitFor(() => expect(clang).toHaveBeenCalledTimes(1));
    const current = await executor.load("second");
    finishFirst();
    expect(await old).toEqual({ status: "superseded" });
    expect(current).toEqual({ status: "done" });
    expect(ran).toEqual([second]);
  });

  test("fails the run when the toolchain cannot load", async () => {
    const setLoading = vi.fn<(loading: boolean) => void>();
    const executor = createCExecutor({
      toolchain: Promise.reject(new Error("offline")),
      console,
      setLoading,
      file: "snippet.c",
      flags: [],
      createLineWriter,
    });
    await expect(executor.load("")).rejects.toThrow("offline");
    expect(setLoading).toHaveBeenLastCalledWith(false);
  });
});

describe("createWasiRunner", () => {
  test("runs the program with an empty stdin, the output streams and its name", async () => {
    const started: { args: string[]; fds: unknown[]; instance: unknown }[] = [];
    class File {
      constructor(readonly data: Uint8Array) {}
    }
    class OpenFile {
      constructor(readonly file: unknown) {}
    }
    class ConsoleStdout {
      constructor(readonly write: (bytes: Uint8Array) => void) {}
    }
    const shim: WasiShim = {
      File,
      OpenFile,
      ConsoleStdout,
      WASI: class {
        wasiImport = {};
        constructor(
          readonly args: string[],
          _env: string[],
          readonly fds: unknown[],
        ) {}
        start(instance: unknown) {
          started.push({ args: this.args, fds: this.fds, instance });
          return 7;
        }
      },
    };
    const streams = {
      stdout: vi.fn<(bytes: Uint8Array) => void>(),
      stderr: vi.fn<(bytes: Uint8Array) => void>(),
    };
    const exitCode = await createWasiRunner(shim, "snippet.c")(EMPTY_WASM_MODULE, streams);
    expect(exitCode).toBe(7);
    expect(started).toEqual([
      {
        args: ["snippet.c"],
        fds: [
          new OpenFile(new File(new Uint8Array())),
          new ConsoleStdout(streams.stdout),
          new ConsoleStdout(streams.stderr),
        ],
        instance: expect.any(WebAssembly.Instance),
      },
    ]);
  });
});
