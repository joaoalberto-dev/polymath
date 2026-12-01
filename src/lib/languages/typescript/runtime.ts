import type { PreviewExecutor } from "@/lib/preview-runtime";

/*
 * Runs inside the preview iframe: the preview document serializes createScriptExecutor with
 * toString(), so it must not reference anything outside its own body.
 */

/** Runs a module for its side effects; its output is whatever it logs. */
export function createScriptExecutor(
  importModule: (code: string) => Promise<unknown>,
): PreviewExecutor<unknown> {
  return { load: (code) => importModule(code), mount: () => undefined };
}
