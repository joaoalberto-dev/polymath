import { describe, expect, test, vi } from "vitest";
import { createPythonExecutor, type PythonInterpreter, snippetTraceback } from "./runtime";

type Stream = (output: string) => void;

function fakeInterpreter(run: (code: string, write: { out: Stream; err: Stream }) => void) {
  const streams: { out: Stream; err: Stream } = { out: () => {}, err: () => {} };
  const namespaces: { value: Record<string, string>; destroyed: boolean }[] = [];
  const packages = new Map<string, Promise<unknown>>();
  const interpreter: PythonInterpreter = {
    setStdout: ({ batched }) => void (streams.out = batched),
    setStderr: ({ batched }) => void (streams.err = batched),
    toPy: (value) => {
      const namespace = { value, destroyed: false };
      namespaces.push(namespace);
      return { destroy: () => void (namespace.destroyed = true) };
    },
    loadPackagesFromImports: (code) => packages.get(code) ?? Promise.resolve([]),
    runPythonAsync: async (code) => run(code, streams),
  };
  return { interpreter, namespaces, packages };
}

function createExecutor(interpreter: Promise<PythonInterpreter>) {
  const console = { log: vi.fn<Console["log"]>(), error: vi.fn<Console["error"]>() };
  const setLoading = vi.fn<(loading: boolean) => void>();
  const executor = createPythonExecutor({
    interpreter,
    console,
    setLoading,
    file: "snippet.py",
    formatError: snippetTraceback,
  });
  const target = { root: document.createElement("div"), showError: vi.fn<(e: unknown) => void>() };
  return { executor, console, setLoading, target };
}

describe("createPythonExecutor", () => {
  test("shows loading until the interpreter is ready", async () => {
    const { interpreter } = fakeInterpreter(() => {});
    const { executor, setLoading } = createExecutor(Promise.resolve(interpreter));
    expect(setLoading.mock.calls).toEqual([[true]]);
    await executor.load("pass");
    expect(setLoading.mock.calls).toEqual([[true], [false]]);
  });

  test("routes output to the console and runs each snippet in a fresh __main__", async () => {
    const fake = fakeInterpreter((code, write) => {
      write.out(`ran ${code}`);
      write.err("warning");
    });
    const { executor, console, target } = createExecutor(Promise.resolve(fake.interpreter));
    const run = await executor.load("a");
    await executor.load("b");
    expect(run).toEqual({ status: "done" });
    expect(executor.mount(run, target)).toBeUndefined();
    expect(console.log.mock.calls).toEqual([["ran a"], ["ran b"]]);
    expect(console.error.mock.calls).toEqual([["warning"], ["warning"]]);
    expect(fake.namespaces).toEqual([
      { value: { __name__: "__main__" }, destroyed: true },
      { value: { __name__: "__main__" }, destroyed: true },
    ]);
    expect(target.showError).not.toHaveBeenCalled();
  });

  test("shows a failed run's traceback from the snippet's first frame", async () => {
    const fake = fakeInterpreter(() => {
      throw new Error(
        'Traceback (most recent call last):\n  File "/lib/_base.py", line 1, in run\n    eval()\n  File "snippet.py", line 1, in <module>\nNameError: x\n',
      );
    });
    const { executor, target } = createExecutor(Promise.resolve(fake.interpreter));
    const run = await executor.load("x");
    executor.mount(run, target);
    expect(target.showError).toHaveBeenCalledWith(
      'Traceback (most recent call last):\n  File "snippet.py", line 1, in <module>\nNameError: x',
    );
  });

  test("never starts a run that a newer one superseded while packages loaded", async () => {
    const ran: string[] = [];
    const fake = fakeInterpreter((code) => void ran.push(code));
    let finishPackages = () => {};
    fake.packages.set("import numpy", new Promise<void>((resolve) => (finishPackages = resolve)));
    const { executor } = createExecutor(Promise.resolve(fake.interpreter));
    const old = executor.load("import numpy");
    await vi.waitFor(() => expect(fake.namespaces).toHaveLength(1));
    const current = await executor.load("print(1)");
    finishPackages();
    expect(await old).toEqual({ status: "superseded" });
    expect(current).toEqual({ status: "done" });
    expect(ran).toEqual(["print(1)"]);
    expect(fake.namespaces.every((namespace) => namespace.destroyed)).toBe(true);
  });

  test("fails the run when the interpreter cannot load", async () => {
    const { executor, setLoading } = createExecutor(Promise.reject(new Error("offline")));
    await expect(executor.load("pass")).rejects.toThrow("offline");
    expect(setLoading).toHaveBeenLastCalledWith(false);
  });
});
