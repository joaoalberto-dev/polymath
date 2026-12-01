import type { PreviewExecutor } from "@/lib/preview-runtime";

/*
 * Runs inside the preview iframe: the preview document serializes createReactExecutor with
 * toString(), so it must not reference anything outside its own body.
 */

type ReactRoot = { render: (children: unknown) => void; unmount: () => void };

export type ReactExecutorEnv = {
  importModule: (code: string) => Promise<unknown>;
  createElement: (type: unknown) => unknown;
  createRoot: (
    container: HTMLElement,
    options: { onUncaughtError: (error: unknown) => void },
  ) => ReactRoot;
};

export function createReactExecutor(env: ReactExecutorEnv): PreviewExecutor<unknown> {
  return {
    load: (code) => env.importModule(code),
    mount: (exports, { root, showError }) => {
      const component =
        typeof exports === "object" && exports !== null && "default" in exports
          ? exports.default
          : undefined;
      if (typeof component !== "function") {
        root.dataset.result = "no-component";
        return undefined;
      }
      const reactRoot = env.createRoot(root, { onUncaughtError: showError });
      reactRoot.render(env.createElement(component));
      return reactRoot;
    },
  };
}
