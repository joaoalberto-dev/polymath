import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { isModelAllowed, readModelTier } from "./model-tier";

describe("model tier", () => {
  test("reads the free tier only from MODEL_TIER=free", () => {
    expect(readModelTier({ MODEL_TIER: "free" })).toBe("free");
    expect(readModelTier({ MODEL_TIER: "any" })).toBe("any");
    expect(readModelTier({})).toBe("any");
    expect(readModelTier(undefined)).toBe("any");
  });

  test("property: the free tier allows exactly the :free models", () => {
    fc.assert(
      fc.property(fc.string(), (model) => {
        expect(isModelAllowed(model, "free")).toBe(model.endsWith(":free"));
        expect(isModelAllowed(model, "any")).toBe(true);
      }),
    );
  });
});
