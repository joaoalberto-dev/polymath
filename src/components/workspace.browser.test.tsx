import { Suspense } from "react";
import { beforeEach, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Workspace } from "./workspace";

// The preview loads React from esm.sh, so the first run can take a moment.
const PREVIEW_TIMEOUT = 10_000;

/**
 * The preview is a sandboxed (cross-origin) iframe, which `expect.element` cannot read from the
 * test page. Playwright-driven actions can, so hovering doubles as a "is visible" assertion.
 */
async function expectInPreview(locator: Locator) {
  await locator.hover({ timeout: PREVIEW_TIMEOUT });
}

function renderWorkspace() {
  return render(
    <TooltipProvider>
      <Suspense>
        <Workspace />
      </Suspense>
    </TooltipProvider>,
  );
}

beforeEach(() => localStorage.clear());

test("renders the starter snippet in the preview", async () => {
  const screen = await renderWorkspace();
  await expect.element(screen.getByRole("button", { name: "Counter" })).toBeVisible();

  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await preview
    .getByRole("button", { name: "Clicked 0 times" })
    .click({ timeout: PREVIEW_TIMEOUT });
  await expectInPreview(preview.getByRole("button", { name: "Clicked 1 times" }));
  await expectInPreview(preview.getByText("render 1"));
});

test("updates the preview as the code changes", async () => {
  const screen = await renderWorkspace();
  const editor = screen.getByRole("textbox", { name: "Code" });
  await editor.fill("export default () => <p>Hello {1 + 1}</p>;");

  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await expectInPreview(preview.getByText("Hello 2"));

  await editor.fill("export default () => <p>Hello");
  await expectInPreview(preview.getByText(/Unexpected token|Unterminated/));

  await editor.fill('console.log("plain", { a: [1, 2] });');
  await expectInPreview(preview.getByText("plain { a: [1, 2] }"));
});

test("creates, renames, persists and deletes snippets", async () => {
  const screen = await renderWorkspace();
  await screen.getByRole("button", { name: "New snippet" }).click();

  const title = screen.getByRole("textbox", { name: "Snippet title" });
  await expect.element(title).toHaveValue("Snippet 2");
  await title.fill("Arrays");
  await expect.element(screen.getByRole("button", { name: "Arrays" })).toBeVisible();

  const stored = JSON.parse(localStorage.getItem("polymath:snippets") ?? "[]");
  expect(stored.map((s: { title: string }) => s.title)).toEqual(["Arrays", "Counter"]);

  await screen.getByRole("button", { name: "Delete Arrays" }).click();
  await expect.element(screen.getByRole("button", { name: "Arrays" })).not.toBeInTheDocument();
  await expect.element(title).toHaveValue("Counter");
});

test("Tab indents and Enter keeps indentation", async () => {
  const screen = await renderWorkspace();
  const editor = screen.getByRole("textbox", { name: "Code" });
  await editor.fill("");
  await editor.click();
  await userEvent.keyboard("if (x) {{{Enter}a;{Enter}{Tab}b");
  await expect.element(editor).toHaveValue("if (x) {\n  a;\n    b");
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(editor).toHaveValue("if (x) {\n  a;\n  b");
});
