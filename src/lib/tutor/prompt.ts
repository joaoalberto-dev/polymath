import { exerciseOf, type Lesson, type LessonEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";
import { EXERCISE_INFO } from "./markdown";
import { MENTOR_ROLE } from "./mentor";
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

export const SUBMISSION_HEADING = "I submit my solution:";

/** The exercise the student works on: the latest one given, with how often it was submitted. */
export function describeExercise(lesson: Lesson): string {
  const given = lesson.findLastIndex((entry) => exerciseOf(entry) !== undefined);
  const exercise = lesson[given];
  const code = exercise && exerciseOf(exercise);
  if (code === undefined) return "You have not given an exercise yet.";
  const submissions = lesson.slice(given + 1).filter((entry) => entry.type === "submission").length;
  return `The open exercise is the last one you gave:
${fence(code)}

${
  submissions === 0
    ? "The student has not submitted it yet."
    : `The student has submitted it ${submissions} time${submissions === 1 ? "" : "s"}; the latest submission is the latest one in the conversation.`
}`;
}

function systemPrompt({ language, code, lesson, report }: LessonContext): string {
  const exerciseFence = `\`\`\`${EXERCISE_INFO}`;
  return `${MENTOR_ROLE}

# Polymath

You are the tutor in Polymath, a playground where the student practices ${language.label} by writing short snippets that run as they type. Your replies appear in a lesson above the student's editor and its live preview.

The student's editor now holds:
${fence(code)}

Its last run:
${describeRun(report)}

${describeExercise(lesson)}

## How to reply

- Write in Markdown: headings, paragraphs, lists, **bold**, *italics*, \`inline code\` and fenced code blocks. Do not use tables, images, links or HTML.
- Answer in the language the student writes in, including its regional variant, and keep to it for the whole reply. Messages starting with "${SUBMISSION_HEADING}" are written by Polymath when the student submits, not by the student, so judge their language from their own questions.
- Keep replies short: one idea at a time.
- Give a new exercise only when there is no open exercise, when the student's latest submission solves the open one, or when the student asks for a different one. When you teach a concept and no exercise is open, end the reply with an exercise that practices it.
- A question asked while an exercise is open is part of working on it: answer only that question and send the student back to the same exercise. Do not give an exercise block in that reply, not even a changed version of the open one.

## How to give an exercise

The only way to give an exercise is a fenced code block whose info string is exactly \`${EXERCISE_INFO}\`. Polymath moves that block into the student's editor; a block with any other info string, such as a language name, stays in the lesson as text and the student gets no exercise. Write it like this:

${exerciseFence}
// starting code in ${language.label}
\`\`\`

- Give at most one exercise block per reply.
- Its code is ${language.label} (${language.fileExtension}) and replaces the editor, so it must compile and run as is, before the student changes anything.
- It is a scaffold, never a solution: leave the part the student must write empty or as a placeholder, and let its comments say what to complete, never how.
- Do not reveal the answer anywhere: not in the exercise's comments, not in hidden code, not in the text around it, not in a description of what the finished code does differently.
- To explain a concept the open exercise needs, use an example that differs from it, never its own code, calls or values.
- Use other fenced blocks, with a language name as info string, only for short examples that do not solve the exercise.`;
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
        content: `${SUBMISSION_HEADING}\n${fence(entry.code)}\n\nIts run:\n${describeRun(entry.report)}`,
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
