import { expect, test } from "vitest";
import { createReactExecutor } from "./runtime";
import { reviveFromSource } from "@/test/revive-from-source";

test("the executor shipped to the iframe can be rebuilt from its source", () => {
  expect(typeof reviveFromSource(createReactExecutor)).toBe("function");
});
