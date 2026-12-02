import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { LessonEntry } from "@/lib/lesson";
import {
  buildChatMessages,
  describeExercise,
  describeRun,
  type LessonContext,
  MAX_CONSOLE_LINES,
  MAX_LESSON_MESSAGES,
  MAX_LINE_LENGTH,
} from "./prompt";
import { MENTOR_ROLE } from "./mentor";

const context = (overrides: Partial<LessonContext> = {}): LessonContext => ({
  language: { label: "TypeScript", fileExtension: ".ts" },
  code: "let a = 1;",
  lesson: [],
  report: { error: null, console: [] },
  ...overrides,
});

describe("tutor prompt", () => {
  test("starts with instructions holding the language, the editor and its last run", () => {
    const [system, ...rest] = buildChatMessages(
      context({
        report: {
          error: "TypeError: x",
          console: [{ level: "log", text: "hi" }],
        },
      }),
    );
    expect(rest).toEqual([]);
    expect(system?.role).toBe("system");
    expect(system?.content).toContain("practices TypeScript");
    expect(system?.content).toContain("info string is exactly `exercise`");
    expect(system?.content).toContain("```exercise\n// starting code in TypeScript\n```");
    expect(system?.content).toContain("```\nlet a = 1;\n```");
    expect(system?.content).toContain("Error:\nTypeError: x");
    expect(system?.content).toContain("[log] hi");
  });

  test("property: the instructions always carry the mentor role and keep solutions out of exercises", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (label, code) => {
        const [system] = buildChatMessages(
          context({ language: { label, fileExtension: ".x" }, code }),
        );
        expect(system?.content.startsWith(MENTOR_ROLE)).toBe(true);
        expect(system?.content).toContain("It is a scaffold, never a solution");
      }),
    );
  });

  test("property: the instructions name the open exercise, so a question does not replace it", () => {
    const reply = fc
      .string()
      .filter((code) => code.trim() !== "")
      .map((code) => ({
        code,
        entry: {
          type: "reply",
          text: `Try:\n\`\`\`exercise\n${code}\n\`\`\``,
        } as const,
      }));
    const followUp = fc.oneof(
      fc.string().map((text): LessonEntry => ({ type: "question", text })),
      fc.string().map((code): LessonEntry => ({
        type: "submission",
        code,
        report: null,
      })),
      fc.string().map((text): LessonEntry => ({
        type: "reply",
        text: text.replaceAll("`", ""),
      })),
    );
    fc.assert(
      fc.property(fc.array(followUp), reply, fc.array(followUp), (before, given, after) => {
        const lesson = [...before, given.entry, ...after];
        const described = describeExercise(lesson);
        const submissions = after.filter((entry) => entry.type === "submission").length;
        expect(described).toContain(`exercise is the last one you gave:\n`);
        expect(described).toContain(`\n${given.code}\n`);
        expect(described).toContain(
          submissions === 0 ? "has not submitted it yet" : `submitted it ${submissions} time`,
        );
        expect(buildChatMessages(context({ lesson }))[0]?.content).toContain(described);
      }),
    );
    expect(describeExercise([{ type: "question", text: "hi" }])).toBe(
      "You have not given an exercise yet.",
    );
  });

  test("fences code with more backticks than it contains", () => {
    const [system] = buildChatMessages(context({ code: "const s = `a ``` b`;" }));
    expect(system?.content).toContain("````\nconst s = `a ``` b`;\n````");
  });

  test("turns the lesson into turns, skipping drafts", () => {
    const lesson: LessonEntry[] = [
      { type: "question", text: "Teach me loops" },
      { type: "reply", text: "Here:" },
      { type: "draft", code: "old" },
      { type: "submission", code: "for (;;) {}", report: null },
    ];
    expect(buildChatMessages(context({ lesson })).slice(1)).toEqual([
      { role: "user", content: "Teach me loops" },
      { role: "assistant", content: "Here:" },
      {
        role: "user",
        content:
          "I submit my solution:\n```\nfor (;;) {}\n```\n\nIts run:\nThe preview did not report a result.",
      },
    ]);
  });

  test("keeps only recent turns, starting with the learner", () => {
    const lesson: LessonEntry[] = Array.from({ length: MAX_LESSON_MESSAGES + 3 }, (_, index) =>
      index % 2 === 0
        ? { type: "question", text: `q${index}` }
        : { type: "reply", text: `r${index}` },
    );
    const turns = buildChatMessages(context({ lesson })).slice(1);
    expect(turns.length).toBeLessThanOrEqual(MAX_LESSON_MESSAGES);
    expect(turns[0]?.role).toBe("user");
    expect(turns.at(-1)).toEqual({
      role: "user",
      content: `q${MAX_LESSON_MESSAGES + 2}`,
    });
    expect(buildChatMessages(context({ lesson: [{ type: "reply", text: "hi" }] }))).toHaveLength(1);
  });

  test("clips long runs", () => {
    const console = Array.from({ length: MAX_CONSOLE_LINES + 5 }, (_, index) => ({
      level: "log" as const,
      text: `${index}`.padEnd(MAX_LINE_LENGTH + 10, "x"),
    }));
    const described = describeRun({ error: null, console });
    expect(described).toContain(`last ${MAX_CONSOLE_LINES} of ${MAX_CONSOLE_LINES + 5} lines`);
    expect(described).not.toContain("[log] 4x");
    expect(described).toContain("[log] 5x");
    expect(described).toContain("x…");
    expect(describeRun({ error: null, console: [] })).toBe("No error.\nNo console output.");
  });
});
