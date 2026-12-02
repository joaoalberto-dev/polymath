import { CodeBlock } from "@/components/code-block";
import { TutorMarkdown } from "@/components/tutor-markdown";
import type { Language } from "@/lib/languages";
import type { Lesson, LessonEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";

type LessonThreadProps = {
  lesson: Lesson;
  language: Pick<Language, "label" | "editor">;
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

/** A lesson's conversation, oldest first, or an invitation to start one. */
export function LessonThread({ lesson, language, streaming, problem }: LessonThreadProps) {
  const grammar = language.editor.grammar;
  const isStreaming = streaming !== undefined;

  if (lesson.length === 0 && !isStreaming && !problem) {
    return (
      <div className="flex flex-col gap-1 py-6 text-center text-sm/6">
        <p className="font-medium">What do you want to learn?</p>
        <p className="text-muted-foreground">
          Ask the tutor about {language.label}. It explains, then gives you a challenge to solve
          right here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 text-sm/6">
      {lesson.map((entry, index) => (
        <Entry key={index} entry={entry} grammar={grammar} />
      ))}
      {isStreaming && (
        <section aria-live="polite" aria-busy>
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
