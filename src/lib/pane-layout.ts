export const DEFAULT_PANE_WIDTH = 600;
export const MIN_PANE_WIDTH = 320;
export const KEYBOARD_STEP = 16;

export type PaneLayout = "centered" | "full";

export function isPaneLayout(value: unknown): value is PaneLayout {
  return value === "centered" || value === "full";
}

export function isPaneWidth(value: unknown): value is number {
  return typeof value === "number" && value >= MIN_PANE_WIDTH;
}

export type Side = "left" | "right";

export type ResizeKey = "ArrowLeft" | "ArrowRight";

export type WidthDrag =
  | { status: "idle" }
  | { status: "dragging"; side: Side; startX: number; startWidth: number };

export function isResizeKey(key: string): key is ResizeKey {
  return key === "ArrowLeft" || key === "ArrowRight";
}

export function clampWidth(width: number, maxWidth: number): number {
  return Math.round(Math.max(MIN_PANE_WIDTH, Math.min(width, maxWidth)));
}

const outward = (side: Side): number => (side === "right" ? 1 : -1);

const EDGES_MOVED_BY_CENTERING = 2;

export function widthFromDrag(
  drag: Extract<WidthDrag, { status: "dragging" }>,
  clientX: number,
  maxWidth: number,
): number {
  const edgeMovement = (clientX - drag.startX) * outward(drag.side);
  return clampWidth(drag.startWidth + edgeMovement * EDGES_MOVED_BY_CENTERING, maxWidth);
}

export function widthFromKey(width: number, side: Side, key: ResizeKey, maxWidth: number): number {
  const edgeMovement = (key === "ArrowRight" ? KEYBOARD_STEP : -KEYBOARD_STEP) * outward(side);
  return clampWidth(width + edgeMovement * EDGES_MOVED_BY_CENTERING, maxWidth);
}
