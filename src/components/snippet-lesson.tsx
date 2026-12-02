"use client";

import { CheckIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { CodeCell, type CodeCellProps } from "@/components/code-cell";
import { LessonComposer } from "@/components/lesson-composer";
import { LessonThread } from "@/components/lesson-thread";
import type { PreviewHandle } from "@/components/preview";
import { contentWidth, ResizableColumn } from "@/components/resizable-column";
import type { WorkspaceLayoutProps } from "@/components/snippet-panes";
import { Button } from "@/components/ui/button";
import { type TutorChat, useTutorChat } from "@/hooks/use-tutor-chat";
import type { TutorModels } from "@/hooks/use-tutor-models";
import { hasExercise } from "@/lib/lesson";
import type { LessonSnippet, SnippetAction } from "@/lib/snippets";
import { cn } from "@/lib/utils";

type SnippetLessonProps = Omit<CodeCellProps, "framed" | "previewRef" | "code"> &
  WorkspaceLayoutProps & {
    snippet: LessonSnippet;
    models: TutorModels;
    dispatch: (action: SnippetAction) => void;
  };

const PROBLEM_MESSAGE = {
  "missing-token": "Add your OpenRouter key in the Tutor menu to ask the tutor.",
  "model-not-allowed": "This model is not available here. Pick another one.",
  "rate-limited": "The model is busy or out of quota. Try again or pick another model.",
  unavailable: "Could not reach the tutor. Try again.",
} satisfies Record<Extract<TutorChat, { status: "failed" }>["problem"], string>;

/** How close to the end the learner must be for the conversation to follow new content. */
const FOLLOW_THRESHOLD_PX = 48;

/**
 * A lesson reads as a conversation, oldest first. The editor and preview join it as the newest
 * block once the tutor has handed out an exercise, and step aside while the tutor replies.
 */
export function SnippetLesson({
  snippet,
  models,
  dispatch,
  layout,
  width,
  onWidthChange,
  ...cell
}: SnippetLessonProps) {
  const previewRef = useRef<PreviewHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const centered = layout === "centered";

  const { chat, ask, submit, stop } = useTutorChat({
    snippet,
    language: cell.language,
    model: models.status === "ready" ? models.selected.id : undefined,
    dispatch,
    readReport: async () => previewRef.current?.requestReport(),
  });
  const streaming = chat.status === "streaming" ? chat.text : undefined;
  const problem = chat.status === "failed" ? PROBLEM_MESSAGE[chat.problem] : undefined;
  const showCell = hasExercise(snippet.lesson) && chat.status !== "streaming";

  // New content keeps the end of the conversation in view, unless the learner scrolled up to read.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;
    const observer = new ResizeObserver(() => {
      if (following.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  function follow() {
    following.current = true;
  }

  return (
    <div data-layout={layout} className={cn("flex min-h-0 flex-1 flex-col", centered && "bg-desk")}>
      <div
        ref={scrollerRef}
        data-slot="lesson-scroller"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          following.current = scrollHeight - scrollTop - clientHeight < FOLLOW_THRESHOLD_PX;
        }}
        className={cn(
          "min-h-0 flex-1 overflow-y-auto [container-type:size]",
          centered && "p-4 md:p-10",
        )}
      >
        <div
          ref={contentRef}
          className="mx-auto flex max-w-full flex-col gap-10"
          style={{ width: centered ? width : "100%" }}
        >
          <div
            className={cn("bg-card p-6", centered ? "rounded-xl border shadow-page" : "border-b")}
          >
            <LessonThread
              lesson={snippet.lesson}
              language={cell.language}
              streaming={streaming}
              problem={problem}
            />
          </div>
          {showCell && (
            <section aria-label="Exercise" className="flex flex-col gap-3">
              <ResizableColumn
                data-testid="snippet-panes"
                className="h-[min(40rem,85cqh)] shrink-0"
                resizable={centered}
                width={width}
                onWidthChange={onWidthChange}
                availableWidth={() => contentWidth(scrollerRef.current)}
              >
                <CodeCell {...cell} previewRef={previewRef} code={snippet.code} framed={centered} />
              </ResizableColumn>
              <div className={cn("flex justify-end", !centered && "px-4 pb-3")}>
                <Button
                  size="sm"
                  disabled={models.status !== "ready" || chat.status === "preparing"}
                  onClick={() => {
                    follow();
                    void submit();
                  }}
                >
                  <CheckIcon />
                  Submit code
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>
      <div
        className={cn("flex justify-center", centered ? "px-4 pb-4 md:px-10 md:pb-6" : "border-t")}
      >
        <div
          className={cn("max-w-full bg-card", centered && "rounded-xl border shadow-page")}
          style={{ width: centered ? width : "100%" }}
        >
          <LessonComposer
            models={models}
            busy={chat.status === "preparing" || chat.status === "streaming"}
            onAsk={(question) => {
              follow();
              void ask(question);
            }}
            onStop={stop}
          />
        </div>
      </div>
    </div>
  );
}
