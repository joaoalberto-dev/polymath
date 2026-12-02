import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { hasExercise, isLessonEntry, type LessonEntry, startExercise } from "./lesson";

const exerciseReply = (code: string): LessonEntry => ({
  type: "reply",
  text: `Try:\n\`\`\`exercise\n${code}\n\`\`\``,
});

describe("lesson", () => {
  test("accepts every kind of entry and rejects malformed ones", () => {
    const entries: LessonEntry[] = [
      { type: "question", text: "q" },
      { type: "reply", text: "r" },
      { type: "submission", code: "c", report: null },
      { type: "submission", code: "c", report: { error: null, console: [] } },
      { type: "draft", code: "d" },
    ];
    for (const entry of entries) expect(isLessonEntry(entry)).toBe(true);
    for (const entry of [
      null,
      { type: "question" },
      { type: "submission", code: "c" },
      { type: "x" },
    ]) {
      expect(isLessonEntry(entry)).toBe(false);
    }
  });

  test("property: the guard never throws", () => {
    fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(typeof isLessonEntry(value)).toBe("boolean");
      }),
    );
  });

  test("knows whether a lesson has handed out an exercise", () => {
    expect(hasExercise([{ type: "reply", text: "no code" }])).toBe(false);
    expect(hasExercise([{ type: "question", text: "q" }, exerciseReply("x")])).toBe(true);
  });

  test("starts an exercise over untouched code without a draft", () => {
    expect(startExercise([], "template", "next", "template")).toEqual({ lesson: [], code: "next" });
    const lesson = [exerciseReply("first")];
    expect(startExercise(lesson, "first", "next", "template")).toEqual({ lesson, code: "next" });
    const submitted: LessonEntry[] = [
      ...lesson,
      { type: "submission", code: "mine", report: null },
    ];
    expect(startExercise(submitted, "mine", "next", "template").lesson).toEqual(submitted);
    expect(startExercise([], "next", "next", "template").lesson).toEqual([]);
  });

  test("keeps edited code as a draft", () => {
    const lesson = [exerciseReply("first")];
    expect(startExercise(lesson, "edited", "next", "template")).toEqual({
      lesson: [...lesson, { type: "draft", code: "edited" }],
      code: "next",
    });
  });
});
