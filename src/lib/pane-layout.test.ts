import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  clampWidth,
  isPaneLayout,
  isPaneWidth,
  isResizeKey,
  KEYBOARD_STEP,
  MIN_PANE_WIDTH,
  type ResizeKey,
  type Side,
  widthFromDrag,
  widthFromKey,
} from "./pane-layout";

const side = fc.constantFrom<Side>("left", "right");
const key = fc.constantFrom<ResizeKey>("ArrowLeft", "ArrowRight");
const maxWidth = fc.integer({ min: MIN_PANE_WIDTH, max: 4000 });
const width = fc.integer({ min: 0, max: 5000 });

describe("pane layout", () => {
  test("property: widths stay between the minimum and the available space", () => {
    fc.assert(
      fc.property(width, maxWidth, (w, max) => {
        const result = clampWidth(w, max);
        expect(result).toBeGreaterThanOrEqual(MIN_PANE_WIDTH);
        expect(result).toBeLessThanOrEqual(max);
      }),
    );
  });

  test("property: dragging an edge and back restores the width", () => {
    fc.assert(
      fc.property(side, maxWidth, fc.integer({ min: -500, max: 500 }), (s, max, dx) => {
        const startWidth = clampWidth(max / 2, max);
        const drag = { status: "dragging" as const, side: s, startX: 1000, startWidth };
        const moved = widthFromDrag(drag, 1000 + dx, max);
        expect(widthFromDrag({ ...drag, startWidth: moved }, 1000, max)).toBe(
          clampWidth(moved, max),
        );
        expect(widthFromDrag(drag, 1000, max)).toBe(startWidth);
      }),
    );
  });

  test("property: opposite arrow keys cancel out away from the bounds", () => {
    fc.assert(
      fc.property(side, key, (s, k) => {
        const max = 2000;
        const start = 1000;
        const opposite: ResizeKey = k === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
        expect(widthFromKey(widthFromKey(start, s, k, max), s, opposite, max)).toBe(start);
      }),
    );
  });

  test("the right edge grows with ArrowRight, the left edge with ArrowLeft", () => {
    expect(widthFromKey(600, "right", "ArrowRight", 2000)).toBe(600 + 2 * KEYBOARD_STEP);
    expect(widthFromKey(600, "left", "ArrowLeft", 2000)).toBe(600 + 2 * KEYBOARD_STEP);
    expect(widthFromKey(600, "left", "ArrowRight", 2000)).toBe(600 - 2 * KEYBOARD_STEP);
  });

  test("recognizes only horizontal arrow keys", () => {
    expect(isResizeKey("ArrowLeft")).toBe(true);
    expect(isResizeKey("ArrowUp")).toBe(false);
  });

  test("validates stored layout preferences", () => {
    expect(isPaneLayout("full")).toBe(true);
    expect(isPaneLayout("wide")).toBe(false);
    expect(isPaneWidth(MIN_PANE_WIDTH)).toBe(true);
    expect(isPaneWidth(MIN_PANE_WIDTH - 1)).toBe(false);
    expect(isPaneWidth("600")).toBe(false);
  });
});
