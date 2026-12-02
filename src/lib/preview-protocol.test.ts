import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { isPreviewEvent, isPreviewMessage } from "./preview-protocol";

const message = fc.oneof(
  fc.record({ type: fc.constant("run"), code: fc.string() }),
  fc.record({ type: fc.constant("error"), message: fc.string() }),
  fc.record({ type: fc.constant("console"), visible: fc.boolean() }),
  fc.record({ type: fc.constant("theme"), theme: fc.constantFrom("light", "dark") }),
  fc.record({ type: fc.constant("report") }),
);
const consoleLine = fc.record({
  level: fc.constantFrom("log", "info", "warn", "error", "debug"),
  text: fc.string(),
});
const event = fc.oneof(
  fc.record({ type: fc.constant("ready") }),
  fc.record({ type: fc.constant("console-count"), count: fc.nat() }),
  fc.record({
    type: fc.constant("report"),
    report: fc.record({ error: fc.option(fc.string()), console: fc.array(consoleLine) }),
  }),
);

describe("preview protocol", () => {
  test("property: valid messages and events are accepted", () => {
    fc.assert(
      fc.property(message, (value) => {
        expect(isPreviewMessage(value)).toBe(true);
      }),
    );
    fc.assert(
      fc.property(event, (value) => {
        expect(isPreviewEvent(value)).toBe(true);
      }),
    );
  });

  test("property: guards never throw on arbitrary input", () => {
    fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(typeof isPreviewMessage(value)).toBe("boolean");
        expect(typeof isPreviewEvent(value)).toBe("boolean");
      }),
    );
  });

  test("rejects messages with a known type but a wrong payload", () => {
    expect(isPreviewMessage({ type: "run", code: 1 })).toBe(false);
    expect(isPreviewMessage({ type: "console" })).toBe(false);
    expect(isPreviewMessage({ type: "theme", theme: "system" })).toBe(false);
    expect(isPreviewMessage({ type: "ready" })).toBe(false);
    expect(isPreviewEvent({ type: "console-count", count: "1" })).toBe(false);
    expect(isPreviewEvent({ type: "run", code: "" })).toBe(false);
    expect(isPreviewEvent({ type: "report", report: { error: 1, console: [] } })).toBe(false);
    expect(
      isPreviewEvent({ type: "report", report: { error: null, console: [{ level: "trace" }] } }),
    ).toBe(false);
    expect(isPreviewEvent(null)).toBe(false);
  });
});
