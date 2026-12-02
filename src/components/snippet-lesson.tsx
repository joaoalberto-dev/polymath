"use client";

import { type ComponentProps, useRef } from "react";
import { LessonComposer } from "@/components/lesson-composer";
import { LessonThread } from "@/components/lesson-thread";
import type { PreviewHandle } from "@/components/preview";
import { SnippetPanes } from "@/components/snippet-panes";
import { type TutorChat, useTutorChat } from "@/hooks/use-tutor-chat";
import type { TutorModels } from "@/hooks/use-tutor-models";
import { hasExercise } from "@/lib/lesson";
import type { Snippet, SnippetAction } from "@/lib/snippets";

type PanesProps = Omit<
  ComponentProps<typeof SnippetPanes>,
  "previewRef" | "cellRef" | "thread" | "composer"
>;

type SnippetLessonProps = PanesProps & {
  snippet: Snippet;
  models: TutorModels;
  dispatch: (action: SnippetAction) => void;
};

const PROBLEM_MESSAGE = {
  "missing-token": "Add your OpenRouter key in the Tutor menu to ask the tutor.",
  "model-not-allowed": "This model is not available here. Pick another one.",
  "rate-limited": "The model is busy or out of quota. Try again or pick another model.",
  unavailable: "Could not reach the tutor. Try again.",
} satisfies Record<Extract<TutorChat, { status: "failed" }>["problem"], string>;

/** A snippet as a lesson: the conversation, then the editor and preview, then the composer. */
export function SnippetLesson({ snippet, models, dispatch, ...panes }: SnippetLessonProps) {
  const previewRef = useRef<PreviewHandle>(null);
  const cellRef = useRef<HTMLDivElement>(null);
  const { chat, ask, submit, stop } = useTutorChat({
    snippet,
    language: panes.language,
    model: models.status === "ready" ? models.selected.id : undefined,
    dispatch,
    readReport: async () => previewRef.current?.requestReport(),
    onExercise: () =>
      requestAnimationFrame(() =>
        cellRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }),
      ),
  });
  const streaming = chat.status === "streaming" ? chat.text : undefined;
  const problem = chat.status === "failed" ? PROBLEM_MESSAGE[chat.problem] : undefined;
  const showThread = snippet.lesson.length > 0 || streaming !== undefined || problem !== undefined;

  return (
    <SnippetPanes
      {...panes}
      previewRef={previewRef}
      cellRef={cellRef}
      thread={
        showThread && (
          <LessonThread
            lesson={snippet.lesson}
            grammar={panes.language.editor.grammar}
            streaming={streaming}
            problem={problem}
          />
        )
      }
      composer={
        <LessonComposer
          models={models}
          busy={chat.status === "streaming"}
          canSubmit={hasExercise(snippet.lesson)}
          onAsk={(question) => void ask(question)}
          onSubmit={() => void submit()}
          onStop={stop}
        />
      }
    />
  );
}
