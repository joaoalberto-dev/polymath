import { describe, expect, test } from "vitest";
import { isModelAllowed, type ModelTier } from "./model-tier";
import { modelsFor } from "./models";
import { isModelList } from "./protocol";

describe("tutor models", () => {
  test.each<ModelTier>(["free", "any"])("offers models the %s tier allows", (tier) => {
    const list = modelsFor(tier);
    expect(isModelList(list)).toBe(true);
    expect(list.default).toBe(list.models[0]?.id);
    for (const model of list.models) expect(isModelAllowed(model.id, tier)).toBe(true);
  });

  test("offers only free models in development", () => {
    expect(modelsFor("free").models.every((model) => model.id.endsWith(":free"))).toBe(true);
    expect(modelsFor("any").models.some((model) => model.id.endsWith(":free"))).toBe(false);
  });

  test("rejects a list whose default is not one of its models", () => {
    expect(isModelList({ models: [{ id: "a", label: "A" }], default: "b" })).toBe(false);
    expect(isModelList({ models: [{ id: "a" }], default: "a" })).toBe(false);
  });
});
