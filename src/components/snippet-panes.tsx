"use client";

import { useRef, useState } from "react";
import { CodeEditor } from "@/components/code-editor";
import { Preview } from "@/components/preview";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";

const PREVIEW_DEBOUNCE_MS = 150;
export const DEFAULT_PANE_WIDTH = 600;
const MIN_PANE_WIDTH = 320;
const KEYBOARD_STEP = 16;

export type PaneLayout = "centered" | "full";

type SnippetPanesProps = {
  code: string;
  onCodeChange: (code: string) => void;
  layout: PaneLayout;
  width: number;
  onWidthChange: (width: number) => void;
  consoleVisible: boolean;
  onConsoleCountChange: (count: number) => void;
};

/**
 * Preview on top, editor below. In the centered layout both are rounded cards with an adjustable
 * width; in the full layout they fill the content area. Both layouts share one element tree, so
 * switching never remounts the preview.
 */
export function SnippetPanes({
  code,
  onCodeChange,
  layout,
  width,
  onWidthChange,
  consoleVisible,
  onConsoleCountChange,
}: SnippetPanesProps) {
  const previewCode = useDebouncedValue(code, PREVIEW_DEBOUNCE_MS);
  const containerRef = useRef<HTMLDivElement>(null);
  const [resizing, setResizing] = useState(false);
  const centered = layout === "centered";

  function maxWidth() {
    const container = containerRef.current;
    if (!container) return Number.POSITIVE_INFINITY;
    const style = getComputedStyle(container);
    return container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  }

  function clampWidth(next: number) {
    return Math.round(Math.max(MIN_PANE_WIDTH, Math.min(next, maxWidth())));
  }

  const card = cn(centered && "overflow-hidden rounded-xl border shadow-xs");

  return (
    <div
      ref={containerRef}
      data-layout={layout}
      className={cn(
        "flex min-h-0 flex-1 justify-center",
        centered && "bg-muted/50 px-8 py-8",
        // Iframes swallow pointer events, which would cut a drag short.
        resizing && "cursor-ew-resize select-none [&_iframe]:pointer-events-none",
      )}
    >
      <div
        data-testid="snippet-panes"
        className="relative h-full max-w-full"
        style={{ width: centered ? width : "100%" }}
      >
        {centered &&
          (["left", "right"] as const).map((side) => (
            <WidthHandle
              key={side}
              side={side}
              width={width}
              onResize={(next) => onWidthChange(clampWidth(next))}
              onResizingChange={setResizing}
            />
          ))}
        <ResizablePanelGroup orientation="vertical" className="h-full">
          <ResizablePanel defaultSize="50%" minSize="10%" className={card}>
            <Preview
              code={previewCode}
              consoleVisible={consoleVisible}
              onConsoleCountChange={onConsoleCountChange}
            />
          </ResizablePanel>
          <ResizableHandle
            withHandle
            className={cn(
              centered && [
                "bg-transparent aria-[orientation=horizontal]:h-8",
                // The library reports pointer proximity as data-separator="hover".
                "[&>div]:h-10 [&>div]:opacity-0 [&>div]:transition-opacity",
                "data-[separator=active]:[&>div]:opacity-100 data-[separator=focus]:[&>div]:opacity-100 data-[separator=hover]:[&>div]:opacity-100",
              ],
            )}
          />
          <ResizablePanel defaultSize="50%" minSize="10%" className={card}>
            <CodeEditor value={code} onValueChange={onCodeChange} className="size-full" />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}

type WidthHandleProps = {
  side: "left" | "right";
  width: number;
  onResize: (width: number) => void;
  onResizingChange: (resizing: boolean) => void;
};

// A focusable separator is the ARIA "splitter" pattern; <hr> cannot hold the grip or take focus.
/* oxlint-disable jsx-a11y/prefer-tag-over-role */
/** Drag handle on one edge of the centered column. The column stays centered, so it grows twice the drag distance. */
function WidthHandle({ side, width, onResize, onResizingChange }: WidthHandleProps) {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  function setDrag(next: { startX: number; startWidth: number } | null) {
    drag.current = next;
    setDragging(next !== null);
    onResizingChange(next !== null);
  }
  const direction = side === "right" ? 1 : -1;

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize width"
      aria-valuenow={width}
      aria-valuemin={MIN_PANE_WIDTH}
      tabIndex={0}
      className={cn(
        // The hit area spans the whole 24px beside the card, so the grip shows when the pointer is near the edge.
        "group absolute inset-y-0 z-10 flex w-6 cursor-ew-resize touch-none items-center justify-center outline-none",
        side === "left" ? "-left-6" : "-right-6",
      )}
      onPointerDown={(event) => {
        // preventDefault stops text selection but also the default focus, so focus explicitly.
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ startX: event.clientX, startWidth: width });
      }}
      onPointerMove={(event) => {
        if (!drag.current) return;
        const delta = (event.clientX - drag.current.startX) * direction;
        onResize(drag.current.startWidth + delta * 2);
      }}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const grows = (event.key === "ArrowRight") === (side === "right");
        onResize(width + (grows ? KEYBOARD_STEP : -KEYBOARD_STEP) * 2);
      }}
    >
      <div
        data-dragging={dragging || undefined}
        className="h-10 w-1 rounded-full bg-border opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:bg-ring group-focus-visible:opacity-100 data-dragging:opacity-100"
      />
    </div>
  );
}
/* oxlint-enable jsx-a11y/prefer-tag-over-role */
