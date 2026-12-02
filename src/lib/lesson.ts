import { isRunReport, type RunReport } from "./preview-protocol";
import { findExercise, parseMarkdown } from "./tutor/markdown";

/** One step of a snippet's conversation with the tutor. */
export type LessonEntry =
  | { type: "question"; text: string }
  | { type: "reply"; text: string }
  | { type: "submission"; code: string; report: RunReport | null }
  /** Code the learner had written when an exercise replaced it. */
  | { type: "draft"; code: string };

export type Lesson = readonly LessonEntry[];

/** What the learner adds to a lesson: a question, or their code to review. */
export type LearnerEntry = Extract<LessonEntry, { type: "question" | "submission" }>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function isLessonEntry(value: unknown): value is LessonEntry {
  if (!isRecord(value)) return false;
  switch (value.type) {
    case "question":
    case "reply":
      return typeof value.text === "string";
    case "submission":
      return typeof value.code === "string" && (value.report === null || isRunReport(value.report));
    case "draft":
      return typeof value.code === "string";
    default:
      return false;
  }
}

export const exerciseOf = (entry: LessonEntry): string | undefined =>
  entry.type === "reply" ? findExercise(parseMarkdown(entry.text)) : undefined;

export const hasExercise = (lesson: Lesson) =>
  lesson.some((entry) => exerciseOf(entry) !== undefined);

/** The code the editor last got from the lesson: the latest exercise, submission or draft. */
function lessonCode(lesson: Lesson): string | undefined {
  for (const entry of lesson.toReversed()) {
    if (entry.type === "submission" || entry.type === "draft") return entry.code;
    const exercise = exerciseOf(entry);
    if (exercise !== undefined) return exercise;
  }
  return undefined;
}

/**
 * Hands the learner a new exercise. Code they wrote since the lesson last set the editor is kept
 * in the lesson as a draft, so starting an exercise never loses work.
 */
export function startExercise(
  lesson: Lesson,
  code: string,
  exercise: string,
  template: string,
): { lesson: LessonEntry[]; code: string } {
  const untouched = code === (lessonCode(lesson) ?? template) || code === exercise;
  return {
    lesson: untouched ? [...lesson] : [...lesson, { type: "draft", code }],
    code: exercise,
  };
}
