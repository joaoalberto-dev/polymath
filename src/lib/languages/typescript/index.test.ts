import { expect, test } from "vitest";
import { typescript } from ".";
import { createScriptExecutor } from "./runtime";
import { reviveFromSource } from "@/test/revive-from-source";

test("rejects JSX, which plain TypeScript does not have", () => {
  expect(typescript.compile("const el = <div />;")).toMatchObject({ ok: false });
});

test("loads packages from esm.sh as they are published", () => {
  const result = typescript.compile('import sum from "lodash/sum";');
  expect(result.ok && result.code).toContain('from "https://esm.sh/lodash/sum"');
});

test("the executor shipped to the iframe can be rebuilt from its source", () => {
  expect(typeof reviveFromSource(createScriptExecutor)).toBe("function");
});
