"use client";

import { type ComponentProps, useState } from "react";
import {
  isResizeKey,
  MIN_PANE_WIDTH,
  type ResizeKey,
  type Side,
  type WidthDrag,
  widthFromDrag,
  widthFromKey,
} from "@/lib/pane-layout";
import { cn } from "@/lib/utils";

const SIDES: readonly Side[] = ["left", "right"];

type ResizableColumnProps = ComponentProps<"div"> & {
  /** Without grips the column fills the available width. */
  resizable: boolean;
  width: number;
  onWidthChange: (width: number) => void;
  availableWidth: () => number;
};

/** The width inside an element's padding, or no limit before it is mounted. */
export function contentWidth(element: HTMLElement | null): number {
  if (!element) return Number.POSITIVE_INFINITY;
  const style = getComputedStyle(element);
  return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}

/** A centered column with a grip on each side that widens or narrows it symmetrically. */
export function ResizableColumn({
  resizable,
  width,
  onWidthChange,
  availableWidth,
  className,
  children,
  ...props
}: ResizableColumnProps) {
  const [drag, setDrag] = useState<WidthDrag>({ status: "idle" });

  return (
    <div
      {...props}
      className={cn(
        "relative max-w-full",
        // Iframes swallow pointer events, which would cut a drag short.
        drag.status === "dragging" && "cursor-ew-resize select-none [&_iframe]:pointer-events-none",
        className,
      )}
      style={{ width: resizable ? width : "100%" }}
    >
      {resizable &&
        SIDES.map((side) => (
          <WidthHandle
            key={side}
            side={side}
            width={width}
            dragging={drag.status === "dragging" && drag.side === side}
            onDragStart={(clientX) =>
              setDrag({ status: "dragging", side, startX: clientX, startWidth: width })
            }
            onDragMove={(clientX) => {
              if (drag.status === "dragging") {
                onWidthChange(widthFromDrag(drag, clientX, availableWidth()));
              }
            }}
            onDragEnd={() => setDrag({ status: "idle" })}
            onKey={(key) => onWidthChange(widthFromKey(width, side, key, availableWidth()))}
          />
        ))}
      {children}
    </div>
  );
}

type WidthHandleProps = {
  side: Side;
  width: number;
  dragging: boolean;
  onDragStart: (clientX: number) => void;
  onDragMove: (clientX: number) => void;
  onDragEnd: () => void;
  onKey: (key: ResizeKey) => void;
};

// A focusable separator is the ARIA "splitter" pattern; <hr> cannot hold the grip or take focus.
/* oxlint-disable jsx-a11y/prefer-tag-over-role */
function WidthHandle({
  side,
  width,
  dragging,
  onDragStart,
  onDragMove,
  onDragEnd,
  onKey,
}: WidthHandleProps) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize width"
      aria-valuenow={width}
      aria-valuemin={MIN_PANE_WIDTH}
      tabIndex={0}
      className={cn(
        "group absolute inset-y-0 z-10 flex w-6 cursor-ew-resize touch-none items-center justify-center outline-none max-md:hidden",
        side === "left" ? "-left-6" : "-right-6",
      )}
      onPointerDown={(event) => {
        // preventDefault stops text selection but also the default focus.
        event.preventDefault();
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        onDragStart(event.clientX);
      }}
      onPointerMove={(event) => onDragMove(event.clientX)}
      onPointerUp={onDragEnd}
      onPointerCancel={onDragEnd}
      onKeyDown={(event) => {
        if (!isResizeKey(event.key)) return;
        event.preventDefault();
        onKey(event.key);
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
