import type { Lesson, LessonEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";
import { EXERCISE_INFO } from "./markdown";
import type { ChatMessage } from "./protocol";

/** Older steps fall out of the conversation so each request stays small. */
export const MAX_LESSON_MESSAGES = 24;
export const MAX_CONSOLE_LINES = 20;
export const MAX_LINE_LENGTH = 300;

export type LessonContext = {
  language: { label: string; fileExtension: string };
  code: string;
  lesson: Lesson;
  report: RunReport | null;
};

const fence = (code: string) => {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  const ticks = "`".repeat(longest + 1);
  return `${ticks}\n${code}\n${ticks}`;
};

const clip = (text: string) =>
  text.length > MAX_LINE_LENGTH ? `${text.slice(0, MAX_LINE_LENGTH)}…` : text;

export function describeRun(report: RunReport | null): string {
  if (!report) return "The preview did not report a result.";
  const lines = report.console.slice(-MAX_CONSOLE_LINES);
  const omitted = report.console.length - lines.length;
  const output = lines.map((line) => `[${line.level}] ${clip(line.text)}`);
  return [
    report.error === null ? "No error." : `Error:\n${clip(report.error)}`,
    lines.length === 0
      ? "No console output."
      : `Console${omitted > 0 ? ` (last ${lines.length} of ${report.console.length} lines)` : ""}:\n${output.join("\n")}`,
  ].join("\n");
}

function systemPrompt({ language, code, report }: LessonContext): string {
  return `You are the tutor in Polymath, a playground where a learner practices ${language.label} by writing short snippets that run as they type.

Teach through short, focused steps: explain one idea in a few sentences, then give a small exercise. When the learner submits code, review it against the exercise: say what works, point to what is wrong with a hint rather than the full answer, and give the next exercise only once the current one is solved.

Write in Markdown: paragraphs, lists, **bold**, *italics*, \`inline code\` and fenced code blocks. Do not use tables, images, links or HTML. Answer in the learner's language.

To give an exercise, include exactly one fenced code block whose info string is \`${EXERCISE_INFO}\`, holding the complete starting code in ${language.label} (${language.fileExtension}). That code replaces the learner's editor, so it must run as is, with comments marking what to complete. Use other fenced blocks only for short examples.

The learner's editor now holds:
${fence(code)}

Its last run:
${describeRun(report)}`;
}

function toMessage(entry: LessonEntry): ChatMessage | undefined {
  switch (entry.type) {
    case "question":
      return { role: "user", content: entry.text };
    case "reply":
      return { role: "assistant", content: entry.text };
    case "submission":
      return {
        role: "user",
        content: `I submit my solution:\n${fence(entry.code)}\n\nIts run:\n${describeRun(entry.report)}`,
      };
    case "draft":
      return undefined;
  }
}

/** The chat for the tutor's next reply: instructions with the editor's state, then the lesson. */
export function buildChatMessages(context: LessonContext): ChatMessage[] {
  const messages = context.lesson.flatMap((entry) => {
    const message = toMessage(entry);
    return message ? [message] : [];
  });
  const recent = messages.slice(-MAX_LESSON_MESSAGES);
  const firstQuestion = recent.findIndex((message) => message.role === "user");
  return [
    { role: "system", content: systemPrompt(context) },
    ...(firstQuestion === -1 ? [] : recent.slice(firstQuestion)),
  ];
}
