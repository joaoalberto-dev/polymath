import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { findExercise, parseInline, parseMarkdown } from "./markdown";

const text = (value: string) => ({ type: "text", text: value });

describe("tutor Markdown: inline", () => {
  test("reads code, strong and emphasis spans", () => {
    expect(parseInline("Use `useState` for **local *state* here** or _not_.")).toEqual([
      text("Use "),
      { type: "code", text: "useState" },
      text(" for "),
      {
        type: "strong",
        children: [text("local "), { type: "emphasis", children: [text("state")] }, text(" here")],
      },
      text(" or "),
      { type: "emphasis", children: [text("not")] },
      text("."),
    ]);
  });

  test("keeps markers that open nothing as text", () => {
    expect(parseInline("2 * 3 * 4, ** c, a lone ` tick and my_snake_case_name")).toEqual([
      text("2 * 3 * 4, ** c, a lone ` tick and my_snake_case_name"),
    ]);
  });

  test("does not read markup inside code spans", () => {
    expect(parseInline("`**not strong**`")).toEqual([{ type: "code", text: "**not strong**" }]);
  });
});

describe("tutor Markdown: blocks", () => {
  test("reads headings, paragraphs, lists and code", () => {
    const source = [
      "## Reducers",
      "A reducer takes",
      "the state.",
      "",
      "- one",
      "  continued",
      "* two",
      "1. first",
      "2) second",
      "```tsx",
      "const a = 1;",
      "",
      "```",
    ].join("\r\n");
    expect(parseMarkdown(source)).toEqual([
      { type: "heading", children: [text("Reducers")] },
      { type: "paragraph", children: [text("A reducer takes the state.")] },
      {
        type: "list",
        ordered: false,
        items: [[text("one continued")], [text("two")]],
      },
      {
        type: "list",
        ordered: true,
        items: [[text("first")], [text("second")]],
      },
      { type: "code", info: "tsx", code: "const a = 1;\n" },
    ]);
  });

  test("ends a paragraph or list where another block starts", () => {
    expect(parseMarkdown("Text\n# Title\n- item\n~~~\nx\n~~~~")).toEqual([
      { type: "paragraph", children: [text("Text")] },
      { type: "heading", children: [text("Title")] },
      { type: "list", ordered: false, items: [[text("item")]] },
      { type: "code", info: "", code: "x" },
    ]);
  });

  test("runs an unclosed fence to the end of a streaming reply", () => {
    expect(parseMarkdown("Try this:\n```exercise\nlet x")).toEqual([
      { type: "paragraph", children: [text("Try this:")] },
      { type: "code", info: "exercise", code: "let x" },
    ]);
  });

  test("finds the last exercise block", () => {
    expect(findExercise(parseMarkdown("```js\na\n```"))).toBeUndefined();
    expect(findExercise(parseMarkdown("```exercise\na\n```\n```exercise\nb\n```"))).toBe("b");
  });

  test("property: any text parses without throwing", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (source) => {
        expect(() => parseMarkdown(source)).not.toThrow();
      }),
    );
  });

  test("property: a fenced block keeps its code verbatim", () => {
    const line = fc
      .oneof(fc.string({ unit: "grapheme" }), fc.constantFrom("```js", "~~~", "  ```tsx", "`x`"))
      .filter((value) => !/[\r\n]/.test(value) && !/^\s*`{3,}\s*$/.test(value));
    fc.assert(
      fc.property(
        fc
          .array(line, { minLength: 1, maxLength: 8 })
          .filter((lines) => !lines.every((value) => value.trim() === "")),
        (codeLines) => {
          const code = codeLines.join("\n");
          expect(parseMarkdown(`Do this:\n\`\`\`exercise\n${code}\n\`\`\`\nThen run it.`)).toEqual([
            { type: "paragraph", children: [text("Do this:")] },
            { type: "code", info: "exercise", code },
            { type: "paragraph", children: [text("Then run it.")] },
          ]);
        },
      ),
    );
  });

  test("property: a reply never holds a code block without code", () => {
    const line = fc.oneof(
      fc.string({ unit: "grapheme" }),
      fc.constantFrom("```", "```tsx", "~~~", "", "   "),
    );
    fc.assert(
      fc.property(fc.array(line, { maxLength: 12 }), (lines) => {
        const codes = parseMarkdown(lines.join("\n")).flatMap((block) =>
          block.type === "code" ? [block.code.trim()] : [],
        );
        expect(codes).not.toContain("");
      }),
    );
    expect(parseMarkdown("```tsx\nlet a\n```\n```")).toEqual([
      { type: "code", info: "tsx", code: "let a" },
    ]);
  });
});
