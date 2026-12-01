import { describe, expect, test, vi } from "vitest";
import { createReactExecutor, type ReactExecutorEnv } from "./runtime";

const App = () => null;

function createExecutor() {
  const rendered: unknown[] = [];
  const createRoot = vi.fn<ReactExecutorEnv["createRoot"]>(() => ({
    render: (children) => void rendered.push(children),
    unmount: () => {},
  }));
  const executor = createReactExecutor({
    importModule: async (code) => ({ code }),
    createElement: (type) => ({ type }),
    createRoot,
  });
  const target = {
    root: document.createElement("div"),
    showError: vi.fn<(error: unknown) => void>(),
  };
  return { executor, target, rendered, createRoot };
}

describe("createReactExecutor", () => {
  test("loads code as a module", async () => {
    const { executor } = createExecutor();
    await expect(executor.load("source")).resolves.toEqual({ code: "source" });
  });

  test("renders a default-exported component and reports its uncaught errors", () => {
    const { executor, target, rendered, createRoot } = createExecutor();
    const mounted = executor.mount({ default: App }, target);
    expect(mounted).toBeDefined();
    expect(rendered).toEqual([{ type: App }]);
    expect(createRoot).toHaveBeenCalledWith(target.root, { onUncaughtError: target.showError });
    expect(target.root.dataset.result).toBeUndefined();
  });

  test("marks modules without a default component as having nothing to render", () => {
    for (const exports of [{ value: 1 }, { default: 42 }, undefined]) {
      const { executor, target, rendered } = createExecutor();
      expect(executor.mount(exports, target)).toBeUndefined();
      expect(rendered).toEqual([]);
      expect(target.root.dataset.result).toBe("no-component");
    }
  });
});
