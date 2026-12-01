import { expect, test } from "vitest";
import { createScriptExecutor } from "./runtime";

test("runs a module for its side effects and mounts nothing", async () => {
  const executor = createScriptExecutor(async (code) => ({ code }));
  const root = document.createElement("div");
  await expect(executor.load("source")).resolves.toEqual({ code: "source" });
  expect(executor.mount({}, { root, showError: () => {} })).toBeUndefined();
  expect(root.childElementCount).toBe(0);
});
