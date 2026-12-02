import { createRef } from "react";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { LANGUAGES } from "@/lib/languages";
import { Preview, type PreviewHandle } from "./preview";

async function renderPreview(code: string) {
  const ref = createRef<PreviewHandle>();
  const screen = await render(
    <Preview ref={ref} language={LANGUAGES.typescript} code={code} consoleVisible theme="light" />,
  );
  return { ref, screen };
}

const requestReport = (ref: { current: PreviewHandle | null }) => {
  if (!ref.current) throw new Error("Preview did not expose its handle");
  return ref.current.requestReport();
};

test("reports what the last run logged and threw", async () => {
  const { ref } = await renderPreview('console.log("hi", 1 + 1);\nthrow new Error("boom");');
  await expect
    .poll(() => requestReport(ref))
    .toEqual({
      error: expect.stringContaining("boom"),
      console: [{ level: "log", text: "hi 2" }],
    });
});
