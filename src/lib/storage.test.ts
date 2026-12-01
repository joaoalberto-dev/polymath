import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type KeyValueStorage, readStored, writeStored } from "./storage";
import { memoryStorage } from "@/test/memory-storage";

const isAnything = (value: unknown): value is unknown => value !== null;
const isNumber = (value: unknown): value is number => typeof value === "number";

describe("storage", () => {
  test("property: written JSON values read back equal", () => {
    fc.assert(
      fc.property(fc.string(), fc.jsonValue(), (key, value) => {
        fc.pre(value !== null);
        const storage = memoryStorage();
        writeStored(storage, key, value);
        expect(readStored(storage, key, isAnything)).toEqual(JSON.parse(JSON.stringify(value)));
      }),
    );
  });

  test("property: reading arbitrary stored text never throws", () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const result = readStored(memoryStorage({ key: raw }), "key", isNumber);
        expect(result === undefined || typeof result === "number").toBe(true);
      }),
    );
  });

  test("returns undefined for missing keys and values failing the guard", () => {
    expect(readStored(memoryStorage(), "missing", isNumber)).toBeUndefined();
    expect(readStored(memoryStorage({ key: '"text"' }), "key", isNumber)).toBeUndefined();
  });

  test("swallows storage write errors", () => {
    const failing: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(() => writeStored(failing, "key", 1)).not.toThrow();
  });
});
