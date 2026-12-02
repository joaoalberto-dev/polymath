"use client";

import { useEffect, useRef } from "react";
import { CodeBlock } from "@/components/code-block";
import { TutorMarkdown } from "@/components/tutor-markdown";
import type { Lesson, LessonEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";

type LessonThreadProps = {
  lesson: Lesson;
  grammar: string;
  /** The reply streaming in, empty until its first words arrive. */
  streaming: string | undefined;
  problem: string | undefined;
};

function Label({ children }: { children: string }) {
  return <p className="mb-1.5 text-xs font-medium text-muted-foreground">{children}</p>;
}

function RunSummary({ report }: { report: RunReport | null }) {
  if (!report) return null;
  const lines = report.console.length;
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      {report.error === null ? "Ran without errors" : "Ran with an error"}
      {lines > 0 && ` · ${lines} console ${lines === 1 ? "line" : "lines"}`}
    </p>
  );
}

function Entry({ entry, grammar }: { entry: LessonEntry; grammar: string }) {
  switch (entry.type) {
    case "question":
      return (
        <section>
          <Label>You</Label>
          <p className="font-medium whitespace-pre-wrap">{entry.text}</p>
        </section>
      );
    case "reply":
      return (
        <section>
          <Label>Tutor</Label>
          <TutorMarkdown text={entry.text} grammar={grammar} />
        </section>
      );
    case "submission":
      return (
        <section>
          <Label>You submitted</Label>
          <CodeBlock code={entry.code} grammar={grammar} />
          <RunSummary report={entry.report} />
        </section>
      );
    case "draft":
      return (
        <details className="group">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground select-none hover:text-foreground">
            Your earlier code
          </summary>
          <CodeBlock code={entry.code} grammar={grammar} className="mt-2" />
        </details>
      );
  }
}

/** The conversation above a snippet's editor and preview. */
export function LessonThread({ lesson, grammar, streaming, problem }: LessonThreadProps) {
  const streamingRef = useRef<HTMLElement>(null);
  const isStreaming = streaming !== undefined;

  useEffect(() => {
    if (isStreaming) streamingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [isStreaming]);

  return (
    <div className="flex flex-col gap-6 text-sm/6">
      {lesson.map((entry, index) => (
        <Entry key={index} entry={entry} grammar={grammar} />
      ))}
      {isStreaming && (
        <section ref={streamingRef} aria-live="polite" aria-busy>
          <Label>Tutor</Label>
          {streaming ? (
            <TutorMarkdown text={streaming} grammar={grammar} />
          ) : (
            <p className="text-muted-foreground">Thinking…</p>
          )}
        </section>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
