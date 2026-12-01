import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { isPreviewMessage } from "./preview-protocol";
import {
  createModuleImporter,
  createTimerTracker,
  createWindowHost,
  formatValue,
  startPreviewRuntime,
} from "./preview-runtime";

/** Rebuilds a function from its source alone, as the preview iframe does. */
function reviveFromSource<T extends (...args: never[]) => unknown>(fn: T): T {
  const revived: unknown = new Function(`return (${fn.toString()})`)();
  if (typeof revived !== "function") throw new Error(`${fn.name} did not revive to a function`);
  return revived as T;
}

describe("formatValue", () => {
  test("property: never throws and matches its serialized copy", () => {
    const revived = reviveFromSource(formatValue);
    fc.assert(
      fc.property(fc.anything({ withMap: true, withSet: true, withDate: true }), (value) => {
        expect(revived(value)).toBe(formatValue(value));
      }),
    );
  });

  test("formats values like a console", () => {
    const circular: Record<string, unknown> = { a: 1 };
    circular.self = circular;
    expect(formatValue("text")).toBe("text");
    expect(formatValue(["text", BigInt(1), Symbol("s"), undefined])).toBe(
      '["text", 1n, Symbol(s), undefined]',
    );
    expect(formatValue({ a: [1, 2] })).toBe("{ a: [1, 2] }");
    expect(formatValue({})).toBe("{}");
    expect(formatValue(circular)).toBe("{ a: 1, self: [Circular] }");
    expect(formatValue(new Map([["k", 1]]))).toBe('Map(1) {"k" => 1}');
    expect(formatValue(new Set([1]))).toBe("Set(1) {1}");
    expect(formatValue(new Date(0))).toBe("1970-01-01T00:00:00.000Z");
    expect(formatValue(new Date(Number.NaN))).toBe("Invalid Date");
    expect(formatValue(new TypeError("bad"))).toBe("TypeError: bad");
    expect(formatValue(function named() {})).toBe("ƒ named()");
    expect(
      formatValue(
        new (class Point {
          x = 1;
        })(),
      ),
    ).toBe("Point { x: 1 }");
    expect(formatValue([[[[[1]]]]])).toBe("[[[[[…]]]]]");
  });
});

describe("serialized runtime", () => {
  test("every function shipped to the iframe can be rebuilt from its source", () => {
    for (const fn of [
      isPreviewMessage,
      createWindowHost,
      createTimerTracker,
      createModuleImporter,
      formatValue,
      startPreviewRuntime,
    ]) {
      expect(typeof reviveFromSource(fn)).toBe("function");
    }
  });
});
