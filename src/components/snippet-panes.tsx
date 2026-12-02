"use client";

import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";
import { CodeEditor } from "@/components/code-editor";
import { Preview, type PreviewHandle } from "@/components/preview";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  isResizeKey,
  MIN_PANE_WIDTH,
  type PaneLayout,
  type ResizeKey,
  type Side,
  type WidthDrag,
  widthFromDrag,
  widthFromKey,
} from "@/lib/pane-layout";
import type { Language } from "@/lib/languages";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PREVIEW_DEBOUNCE_MS = 150;
const SIDES: readonly Side[] = ["left", "right"];

type SnippetPanesProps = {
  previewRef?: Ref<PreviewHandle>;
  /** The lesson above the editor and preview, if there is one. */
  thread?: ReactNode;
  composer?: ReactNode;
  cellRef?: Ref<HTMLDivElement>;
  language: Language;
  code: string;
  onCodeChange: (code: string) => void;
  layout: PaneLayout;
  width: number;
  onWidthChange: (width: number) => void;
  consoleVisible: boolean;
  theme: Theme;
  onConsoleCountChange: (count: number) => void;
};

export function SnippetPanes({
  previewRef,
  thread,
  composer,
  cellRef,
  language,
  code,
  onCodeChange,
  layout,
  width,
  onWidthChange,
  consoleVisible,
  theme,
  onConsoleCountChange,
}: SnippetPanesProps) {
  const previewCode = useDebouncedValue(code, PREVIEW_DEBOUNCE_MS);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<WidthDrag>({ status: "idle" });
  const centered = layout === "centered";

  useEffect(() => {
    const scroller = scrollerRef.current;
    // The editor and preview come last, so a snippet opens on them with its lesson above.
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, []);

  function availableWidth() {
    const container = scrollerRef.current;
    if (!container) return Number.POSITIVE_INFINITY;
    const style = getComputedStyle(container);
    return container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  }

  const card = cn(centered && "overflow-hidden rounded-xl border shadow-page");
  const column = { width: centered ? width : "100%" };

  return (
    <div
      data-layout={layout}
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        centered && "bg-desk",
        // Iframes swallow pointer events, which would cut a drag short.
        drag.status === "dragging" && "cursor-ew-resize select-none [&_iframe]:pointer-events-none",
      )}
    >
      <div
        ref={scrollerRef}
        data-slot="lesson-scroller"
        className={cn(
          "min-h-0 flex-1 overflow-y-auto [container-type:size]",
          centered && "p-4 md:p-10",
        )}
      >
        <div className="mx-auto flex max-w-full flex-col gap-10" style={column}>
          {thread && (
            <div className={cn("bg-card p-6", centered ? card : "border-b")}>{thread}</div>
          )}
          <div ref={cellRef} data-testid="snippet-panes" className="relative h-[100cqh] shrink-0">
            {centered &&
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
            <ResizablePanelGroup orientation="vertical" className="h-full">
              <ResizablePanel defaultSize="50%" minSize="10%" className={card}>
                <Preview
                  ref={previewRef}
                  language={language}
                  code={previewCode}
                  consoleVisible={consoleVisible}
                  theme={theme}
                  onConsoleCountChange={onConsoleCountChange}
                />
              </ResizablePanel>
              <ResizableHandle
                withHandle
                className={cn(
                  centered && [
                    "bg-transparent aria-[orientation=horizontal]:h-10",
                    "[&>div]:h-10 [&>div]:opacity-0 [&>div]:transition-opacity",
                    "data-[separator=active]:[&>div]:opacity-100 data-[separator=focus]:[&>div]:opacity-100 data-[separator=hover]:[&>div]:opacity-100",
                  ],
                )}
              />
              <ResizablePanel defaultSize="50%" minSize="10%" className={card}>
                <CodeEditor
                  settings={language.editor}
                  value={code}
                  onValueChange={onCodeChange}
                  className="size-full"
                />
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
        </div>
      </div>
      {composer && (
        <div
          className={cn(
            "flex justify-center",
            centered ? "px-4 pb-4 md:px-10 md:pb-6" : "border-t",
          )}
        >
          <div
            className={cn("max-w-full bg-card", centered && "rounded-xl border shadow-page")}
            style={column}
          >
            {composer}
          </div>
        </div>
      )}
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
