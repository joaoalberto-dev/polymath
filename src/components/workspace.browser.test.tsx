import * as fc from "fast-check";
import { Suspense } from "react";
import { beforeEach, expect, test } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_PANE_WIDTH, type ResizeKey, type Side, widthFromKey } from "@/lib/pane-layout";
import { decodeShare, encodeShare, type SharedSnippet, withHash } from "@/lib/share";
import { Workspace } from "./workspace";

// The preview loads React from esm.sh, so the first run can take a moment.
const PREVIEW_TIMEOUT = 10_000;

// Pyodide downloads a WebAssembly CPython on the first run.
const PYTHON_TIMEOUT = 60_000;

// Clang and LLD in WebAssembly download on the first run.
const C_TIMEOUT = 120_000;

/**
 * The preview is a sandboxed (cross-origin) iframe, which `expect.element` cannot read from the
 * test page. Playwright-driven actions can, so hovering doubles as a "is visible" assertion.
 */
async function expectInPreview(locator: Locator, timeout = PREVIEW_TIMEOUT) {
  await locator.hover({ timeout });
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

async function newSnippet(screen: Awaited<ReturnType<typeof renderWorkspace>>, language: string) {
  await screen.getByRole("button", { name: "New snippet" }).click();
  await page.getByRole("menuitem", { name: language, exact: true }).click();
}

beforeEach(() => {
  localStorage.clear();
  history.replaceState(history.state, "", withHash(location.href, ""));
});

test("renders the starter snippet in the preview", async () => {
  const screen = await renderWorkspace();
  await expect.element(screen.getByRole("button", { name: "Counter" })).toBeVisible();

  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await preview
    .getByRole("button", { name: "Clicked 0 times" })
    .click({ timeout: PREVIEW_TIMEOUT });
  await expectInPreview(preview.getByRole("button", { name: "Clicked 1 times" }));
});

test("console is hidden until toggled and counts its lines", async () => {
  const screen = await renderWorkspace();
  const toggle = screen.getByRole("button", { name: /Console/ });
  const preview = page.frameLocator(screen.getByTitle("Preview"));

  await preview
    .getByRole("button", { name: "Clicked 0 times" })
    .click({ timeout: PREVIEW_TIMEOUT });
  await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
  await expect.element(toggle).toHaveTextContent("Console2");
  await expect(preview.getByText("render 1").hover({ timeout: 500 })).rejects.toThrow("Timeout");

  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
  await expectInPreview(preview.getByText("render 1"));
  expect(localStorage.getItem("polymath:console")).toBe("true");
});

test("updates the preview as the code changes", async () => {
  const screen = await renderWorkspace();
  const editor = screen.getByRole("textbox", { name: "Code" });
  await editor.fill("export default () => <p>Hello {1 + 1}</p>;");

  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await expectInPreview(preview.getByText("Hello 2"));

  await editor.fill("export default () => <p>Hello");
  await expectInPreview(preview.getByText(/Unexpected token|Unterminated/));

  await screen.getByRole("button", { name: /Console/ }).click();
  await editor.fill('console.log("plain", { a: [1, 2] });');
  await expectInPreview(preview.getByText("plain { a: [1, 2] }"));
});

test("creates a snippet in the chosen language and shows its console output", async () => {
  const screen = await renderWorkspace();
  await expect.element(screen.getByRole("button", { name: /Console/ })).toBeVisible();
  await newSnippet(screen, "TypeScript");

  await expect
    .element(screen.getByRole("textbox", { name: "Snippet title" }))
    .toHaveValue("Snippet 2");
  await expect.element(screen.getByRole("button", { name: /Console/ })).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("button", { name: "Snippet 2" }).getByText(".ts", { exact: true }))
    .toBeVisible();
  await expect
    .element(screen.getByRole("button", { name: "Counter" }).getByText(".tsx", { exact: true }))
    .toBeVisible();
  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await expectInPreview(preview.getByText("5"));

  await screen
    .getByRole("textbox", { name: "Code" })
    .fill("const n: number = 2;\nconsole.log(n * 21);");
  await expectInPreview(preview.getByText("42"));

  const stored = JSON.parse(localStorage.getItem("polymath:snippets") ?? "[]");
  expect(stored.map((s: { language: string }) => s.language)).toEqual(["typescript", "react"]);

  await screen.getByRole("button", { name: "Counter" }).click();
  await expect.element(screen.getByRole("button", { name: /Console/ })).toBeVisible();
});

test("creates, renames, persists and deletes snippets after confirmation", async () => {
  const screen = await renderWorkspace();
  await newSnippet(screen, "React");

  const title = screen.getByRole("textbox", { name: "Snippet title" });
  await expect.element(title).toHaveValue("Snippet 2");
  await title.fill("Arrays");
  await expect.element(screen.getByRole("button", { name: "Arrays" })).toBeVisible();

  const stored = JSON.parse(localStorage.getItem("polymath:snippets") ?? "[]");
  expect(stored.map((s: { title: string }) => s.title)).toEqual(["Arrays", "Counter"]);

  await screen.getByRole("button", { name: "Delete Arrays" }).click();
  const confirm = screen.getByRole("button", { name: "Confirm" });
  await expect.element(confirm).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(confirm).not.toBeInTheDocument();
  await expect.element(screen.getByRole("button", { name: "Arrays" })).toBeVisible();

  await screen.getByRole("button", { name: "Delete Arrays" }).click();
  await confirm.click();
  await expect.element(screen.getByRole("button", { name: "Arrays" })).not.toBeInTheDocument();
  await expect.element(title).toHaveValue("Counter");
});

test("only shared snippets keep their code in the URL", async () => {
  const screen = await renderWorkspace();
  await screen.getByRole("button", { name: "Share" }).click();
  await expect.element(screen.getByRole("button", { name: "Link copied" })).toBeVisible();
  const copied = await navigator.clipboard.readText();
  await expect.poll(() => location.href).toBe(copied);
  const sharedHash = location.hash;
  expect(decodeShare(sharedHash)).toMatchObject({ title: "Counter" });

  await newSnippet(screen, "React");
  await expect.poll(() => location.hash).toBe("");

  await screen.getByRole("button", { name: "Counter" }).click();
  await expect.poll(() => location.hash).toBe(sharedHash);

  await screen.getByRole("textbox", { name: "Code" }).fill("export default () => 1;");
  await expect
    .poll(() => decodeShare(location.hash))
    .toEqual({ title: "Counter", language: "react", code: "export default () => 1;" });

  const stored = JSON.parse(localStorage.getItem("polymath:snippets") ?? "[]");
  expect(stored.map((s: { shared: boolean }) => s.shared)).toEqual([false, true]);
});

test("opens a shared link once, even after reloading", async () => {
  const shared: SharedSnippet = {
    title: "Greeting",
    language: "react",
    code: "export default () => <p>Olá</p>;",
  };
  history.replaceState(history.state, "", withHash(location.href, encodeShare(shared)));

  const first = await renderWorkspace();
  const title = first.getByRole("textbox", { name: "Snippet title" });
  await expect.element(title).toHaveValue("Greeting");
  await expectInPreview(page.frameLocator(first.getByTitle("Preview")).getByText("Olá"));
  await first.unmount();

  const reloaded = await renderWorkspace();
  await expect
    .element(reloaded.getByRole("textbox", { name: "Snippet title" }))
    .toHaveValue("Greeting");
  expect(reloaded.getByRole("button", { name: "Greeting" }).all()).toHaveLength(1);

  location.hash = encodeShare({ title: "Other", language: "react", code: "" });
  await expect
    .element(reloaded.getByRole("textbox", { name: "Snippet title" }))
    .toHaveValue("Other");
});

test("property: the delete action is vertically centered on the snippet title", async () => {
  const screen = await renderWorkspace();
  const title = screen.getByRole("button", { name: "Counter" }).getByText("Counter");
  const center = (element: Element) => {
    const { top, height } = element.getBoundingClientRect();
    return top + height / 2;
  };
  const action = () => screen.getByRole("button", { name: /^(Delete Counter|Confirm)$/ }).element();

  await fc.assert(
    fc.asyncProperty(fc.boolean(), async (confirming) => {
      await userEvent.keyboard("{Escape}");
      if (confirming) await screen.getByRole("button", { name: "Delete Counter" }).click();
      await expect
        .poll(() => Math.abs(center(action()) - center(title.element())))
        .toBeLessThanOrEqual(0.5);
    }),
    { numRuns: 4 },
  );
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

test("Python snippets indent by four spaces and open blocks with a colon", async () => {
  const screen = await renderWorkspace();
  await newSnippet(screen, "Python");
  const editor = screen.getByRole("textbox", { name: "Code" });
  await editor.fill("");
  await editor.click();
  await userEvent.keyboard("def f():{Enter}return 1");
  await expect.element(editor).toHaveValue("def f():\n    return 1");
});

test(
  "runs Python snippets and shows tracebacks from the snippet",
  { timeout: PYTHON_TIMEOUT * 2 },
  async () => {
    const screen = await renderWorkspace();
    await newSnippet(screen, "Python");
    const preview = page.frameLocator(screen.getByTitle("Preview"));
    await expectInPreview(preview.getByText("[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]"), PYTHON_TIMEOUT);

    await screen.getByRole("textbox", { name: "Code" }).fill("print('before')\n1 / 0");
    await expectInPreview(preview.getByText("before"));
    await expectInPreview(preview.getByText(/ZeroDivisionError: division by zero/));
    await expect(preview.getByText(/_pyodide/).hover({ timeout: 500 })).rejects.toThrow("Timeout");
  },
);

test("runs C snippets and shows clang's diagnostics", { timeout: C_TIMEOUT * 2 }, async () => {
  const screen = await renderWorkspace();
  await newSnippet(screen, "C");
  const preview = page.frameLocator(screen.getByTitle("Preview"));
  await expectInPreview(preview.getByText("5! = 120"), C_TIMEOUT);

  const editor = screen.getByRole("textbox", { name: "Code" });
  await editor.fill('#include <stdio.h>\nint main(void) { printf("no newline"); }');
  await expectInPreview(preview.getByText("no newline"));
  await editor.fill("int main(void) { return y; }");
  await expectInPreview(preview.getByText(/snippet\.c:1:25: error: use of undeclared/));
});

test("centered layout has a draggable width and toggles to full width", async () => {
  const screen = await renderWorkspace();
  const panes = screen.getByTestId("snippet-panes");
  const width = () => Math.round(panes.element().getBoundingClientRect().width);
  expect(width()).toBe(DEFAULT_PANE_WIDTH);

  const [, right] = screen.getByRole("separator", { name: "Resize width" }).all();
  const handle = right!.element();
  const pointer = { pointerId: 1, bubbles: true, clientY: 100 };
  const dragDistance = 50;
  for (const [type, clientX] of [
    ["pointerdown", 1000],
    ["pointermove", 1000 + dragDistance],
    ["pointerup", 1000 + dragDistance],
  ] as const) {
    handle.dispatchEvent(new PointerEvent(type, { ...pointer, clientX }));
    await nextTask();
  }
  const dragged = DEFAULT_PANE_WIDTH + 2 * dragDistance;
  await expect.poll(width).toBe(dragged);
  expect(localStorage.getItem("polymath:pane-width")).toBe(String(dragged));

  await screen.getByRole("button", { name: "Full width layout" }).click();
  const content = panes
    .element()
    .closest("[data-slot=lesson-scroller]")!
    .getBoundingClientRect().width;
  expect(width()).toBe(Math.round(content));
  await expect
    .element(screen.getByRole("separator", { name: "Resize width" }))
    .not.toBeInTheDocument();

  await screen.getByRole("button", { name: "Centered layout" }).click();
  await expect.poll(width).toBe(dragged);
  expect(localStorage.getItem("polymath:layout")).toBe('"centered"');
});

function nextTask() {
  return new Promise((resolve) => setTimeout(resolve));
}

function opacity(handle: Element) {
  return () => getComputedStyle(handle.firstElementChild!).opacity;
}

test("resize grips only show when the pointer is near", async () => {
  const screen = await renderWorkspace();

  const vertical = document.querySelector("[data-slot=resizable-handle]")!;
  const [left, right] = screen.getByRole("separator", { name: "Resize width" }).all();
  for (const handle of [vertical, left!.element(), right!.element()]) {
    expect(opacity(handle)()).toBe("0");
  }

  await userEvent.hover(page.elementLocator(vertical));
  await expect.poll(opacity(vertical)).toBe("1");

  await userEvent.hover(right!);
  await expect.poll(opacity(right!.element())).toBe("1");
  await expect.poll(opacity(vertical)).toBe("0");
  expect(opacity(left!.element())()).toBe("0");
});

test("property: arrow keys resize the width from the last clicked handle", async () => {
  const screen = await renderWorkspace();
  const panes = screen.getByTestId("snippet-panes");
  const [left, right] = screen.getByRole("separator", { name: "Resize width" }).all();
  const handles = { left: left!, right: right! };
  const container = panes.element().closest<HTMLElement>("[data-slot=lesson-scroller]")!;
  const style = getComputedStyle(container);
  const available =
    container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const width = () => Math.round(panes.element().getBoundingClientRect().width);

  await fc.assert(
    fc.asyncProperty(
      fc.array(
        fc.tuple(
          fc.constantFrom<Side>("left", "right"),
          fc.constantFrom<ResizeKey>("ArrowLeft", "ArrowRight"),
        ),
        { minLength: 1, maxLength: 4 },
      ),
      async (steps) => {
        let expected = width();
        for (const [side, key] of steps) {
          await userEvent.click(handles[side]);
          await userEvent.keyboard(`{${key}}`);
          expected = widthFromKey(expected, side, key, available);
          await expect.poll(width).toBe(expected);
        }
      },
    ),
    { numRuns: 10 },
  );
});

test("cycles the theme from the sidebar footer and persists it", async () => {
  const screen = await renderWorkspace();
  const root = document.documentElement;
  const toggle = screen.getByRole("button", { name: "System theme" });
  await expect.element(toggle).toBeVisible();
  expect(toggle.element().closest('[data-sidebar="footer"]')).not.toBeNull();

  await toggle.click();
  await expect.element(screen.getByRole("button", { name: "Light theme" })).toBeVisible();
  expect(root.classList.contains("dark")).toBe(false);

  await screen.getByRole("button", { name: "Light theme" }).click();
  await expect.element(screen.getByRole("button", { name: "Dark theme" })).toBeVisible();
  expect(root.classList.contains("dark")).toBe(true);
  expect(root.style.colorScheme).toBe("dark");
  expect(localStorage.getItem("polymath:theme")).toBe('"dark"');

  await screen.getByRole("button", { name: "Dark theme" }).click();
  await expect.element(screen.getByRole("button", { name: "System theme" })).toBeVisible();
  expect(localStorage.getItem("polymath:theme")).toBe('"system"');
});
