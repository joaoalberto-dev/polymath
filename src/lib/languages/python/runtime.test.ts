import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { createPythonExecutor, SNIPPET_FILE, snippetTraceback } from "./runtime";
import { reviveFromSource } from "@/test/revive-from-source";

const HEADER = "Traceback (most recent call last):";
const runnerFrame = fc
  .tuple(fc.stringMatching(/^[a-z_/.]{1,20}$/), fc.nat(999), fc.stringMatching(/^[ -~]{0,30}$/))
  .map(([path, line, code]) => [`  File "/lib/${path}", line ${line}, in run`, `    ${code}`]);
const snippetFrame = fc
  .tuple(fc.nat(999), fc.stringMatching(/^[ -~]{0,30}$/))
  .map(([line, code]) => [`  File "${SNIPPET_FILE}", line ${line}, in <module>`, `    ${code}`]);
const errorLine = fc.stringMatching(/^[A-Z][A-Za-z]{0,15}Error: [ -~]{0,29}[!-~]$/);

describe("snippetTraceback", () => {
  test("property: keeps the snippet's frames and the error, never the runner's frames", () => {
    fc.assert(
      fc.property(
        fc.array(runnerFrame, { maxLength: 4 }),
        fc.array(snippetFrame, { minLength: 1, maxLength: 4 }),
        errorLine,
        (runner, snippet, error) => {
          const traceback = [HEADER, ...runner.flat(), ...snippet.flat(), error, ""].join("\n");
          expect(snippetTraceback(traceback, SNIPPET_FILE)).toBe(
            [HEADER, ...snippet.flat(), error].join("\n"),
          );
        },
      ),
    );
  });

  test("leaves messages that are not snippet tracebacks as they are", () => {
    expect(snippetTraceback("Failed to fetch\n", SNIPPET_FILE)).toBe("Failed to fetch");
    const runnerOnly = `${HEADER}\n  File "/lib/x.py", line 1, in run\nMemoryError: out`;
    expect(snippetTraceback(runnerOnly, SNIPPET_FILE)).toBe(runnerOnly);
  });
});

test("the functions shipped to the iframe can be rebuilt from their source", () => {
  for (const fn of [createPythonExecutor, snippetTraceback]) {
    expect(typeof reviveFromSource(fn)).toBe("function");
  }
});
