import { expect, test } from "vitest";
import { react } from ".";

test("compiles JSX with the automatic runtime and keeps React imports for the import map", () => {
  const result = react.compile(
    'import { useState } from "react"; export default () => <h1>Hi</h1>;',
  );
  expect(result.ok && result.code).toContain('from "react"');
  expect(result.ok && result.code).toContain('from "react/jsx-runtime"');
});

test("shares the preview's React with packages from esm.sh", () => {
  const result = react.compile('import confetti from "canvas-confetti";');
  expect(result.ok && result.code).toContain(
    '"https://esm.sh/canvas-confetti?external=react,react-dom"',
  );
});
