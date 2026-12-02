"use client";

import { useRef } from "react";
import { CodeCell, type CodeCellProps } from "@/components/code-cell";
import { contentWidth, ResizableColumn } from "@/components/resizable-column";
import type { PaneLayout } from "@/lib/pane-layout";
import { cn } from "@/lib/utils";

export type WorkspaceLayoutProps = {
  layout: PaneLayout;
  width: number;
  onWidthChange: (width: number) => void;
};

type SnippetPanesProps = Omit<CodeCellProps, "framed" | "previewRef"> & WorkspaceLayoutProps;

/** A playground: the preview and editor fill the workspace. */
export function SnippetPanes({ layout, width, onWidthChange, ...cell }: SnippetPanesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const centered = layout === "centered";

  return (
    <div
      ref={containerRef}
      data-layout={layout}
      className={cn("flex min-h-0 flex-1 justify-center", centered && "bg-desk p-4 md:p-10")}
    >
      <ResizableColumn
        data-testid="snippet-panes"
        className="h-full"
        resizable={centered}
        width={width}
        onWidthChange={onWidthChange}
        availableWidth={() => contentWidth(containerRef.current)}
      >
        <CodeCell {...cell} framed={centered} />
      </ResizableColumn>
    </div>
  );
}
