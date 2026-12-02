"use client";

import type { Ref } from "react";
import { CodeEditor } from "@/components/code-editor";
import { Preview, type PreviewHandle } from "@/components/preview";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { Language } from "@/lib/languages";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PREVIEW_DEBOUNCE_MS = 150;

export type CodeCellProps = {
  previewRef?: Ref<PreviewHandle>;
  language: Language;
  code: string;
  onCodeChange: (code: string) => void;
  /** Draws the preview and editor as cards on the desk instead of edge to edge. */
  framed: boolean;
  consoleVisible: boolean;
  theme: Theme;
  onConsoleCountChange: (count: number) => void;
};

/** The preview above the editor, split by a draggable gap. Fills its parent's height. */
export function CodeCell({
  previewRef,
  language,
  code,
  onCodeChange,
  framed,
  consoleVisible,
  theme,
  onConsoleCountChange,
}: CodeCellProps) {
  const previewCode = useDebouncedValue(code, PREVIEW_DEBOUNCE_MS);
  const card = cn(framed && "overflow-hidden rounded-xl border shadow-page");

  return (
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
          framed && [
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
  );
}
