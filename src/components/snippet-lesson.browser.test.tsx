import { Suspense } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { withHash } from "@/lib/share";
import { modelsFor } from "@/lib/tutor/models";
import { type ChatRequest, isChatRequest } from "@/lib/tutor/protocol";
import { Workspace } from "./workspace";

const EXERCISE = 'const total = 0;\nconsole.log("total", total);';

const delta = (content: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

function sse(chunks: readonly string[], signal?: AbortSignal | null, open = false) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        if (!open) controller.close();
        signal?.addEventListener("abort", () =>
          controller.error(new DOMException("Aborted", "AbortError")),
        );
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
}

type ChatRoute = (chat: ChatRequest, signal: AbortSignal | null | undefined) => Response;

function mockTutorApi(replies: ChatRoute[], models: Response = Response.json(modelsFor("free"))) {
  const chats: ChatRequest[] = [];
  vi.spyOn(window, "fetch").mockImplementation(async (input, init) => {
    const path = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (path === "/api/tutor/models") return models.clone();
    if (path !== "/api/tutor/chat") throw new Error(`Unexpected fetch of ${path}`);
    const chat: unknown = JSON.parse(String(init?.body));
    if (!isChatRequest(chat)) throw new Error("Malformed chat request");
    chats.push(chat);
    const reply = replies.shift();
    if (!reply) throw new Error("No reply left");
    return reply(chat, init?.signal);
  });
  return chats;
}

const replyWith =
  (...pieces: string[]): ChatRoute =>
  () =>
    sse([...pieces.map(delta), "data: [DONE]\n\n"]);

function workspace(key = "workspace") {
  return (
    <TooltipProvider>
      <Suspense>
        <Workspace key={key} />
      </Suspense>
    </TooltipProvider>
  );
}

async function renderTypeScriptLesson() {
  const screen = await render(workspace());
  await screen.getByRole("button", { name: "New snippet" }).click();
  await page.getByRole("menuitem", { name: "TypeScript with tutor" }).click();
  return screen;
}

async function ask(screen: Awaited<ReturnType<typeof renderTypeScriptLesson>>, text: string) {
  const composer = screen.getByRole("textbox", { name: "Ask the tutor" });
  await expect.element(composer).toBeEnabled();
  await composer.fill(text);
  await userEvent.keyboard("{Enter}");
}

beforeEach(() => {
  localStorage.clear();
  history.replaceState(history.state, "", withHash(location.href, ""));
});

afterEach(() => {
  vi.restoreAllMocks();
});

test("a lesson starts with an invitation and no editor", async () => {
  mockTutorApi([]);
  const screen = await renderTypeScriptLesson();
  await expect.element(screen.getByText("What do you want to learn?")).toBeVisible();
  await expect.element(screen.getByRole("textbox", { name: "Code" })).not.toBeInTheDocument();
  await expect.element(screen.getByRole("button", { name: "Lesson 2" })).toBeVisible();
});

test("asks the tutor, then shows the exercise in an editor below the reply", async () => {
  let finishReply = () => {};
  const chats = mockTutorApi([
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            const encoder = new TextEncoder();
            controller.enqueue(encoder.encode(delta("Sums add **numbers**.\n\n")));
            finishReply = () => {
              controller.enqueue(encoder.encode(delta(`\`\`\`exercise\n${EXERCISE}\n\`\`\``)));
              controller.close();
            };
          },
        }),
      ),
  ]);
  const screen = await renderTypeScriptLesson();

  await ask(screen, "Teach me sums");

  await expect.element(screen.getByText("Teach me sums")).toBeVisible();
  await expect.element(screen.getByText("numbers", { exact: true })).toBeVisible();
  await expect.element(screen.getByRole("textbox", { name: "Code" })).not.toBeInTheDocument();
  finishReply();

  const editor = screen.getByRole("textbox", { name: "Code" });
  await expect.element(editor).toHaveValue(EXERCISE);
  await expect.element(screen.getByRole("button", { name: "Submit code" })).toBeVisible();
  await expect.element(screen.getByRole("textbox", { name: "Ask the tutor" })).toHaveValue("");
  const reply = screen.getByText("numbers", { exact: true }).element();
  expect(reply.compareDocumentPosition(editor.element())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

  const [chat] = chats;
  expect(chat?.model).toBe(modelsFor("free").default);
  expect(chat?.messages[0]?.role).toBe("system");
  expect(chat?.messages[0]?.content).toContain("practices TypeScript");
  expect(chat?.messages.at(-1)).toEqual({ role: "user", content: "Teach me sums" });
});

test("submits the code with its run and shows the feedback", async () => {
  const chats = mockTutorApi([
    replyWith(`Try it:\n\`\`\`exercise\n${EXERCISE}\n\`\`\``),
    replyWith("Close: `total` never changes."),
  ]);
  const screen = await renderTypeScriptLesson();
  await ask(screen, "Teach me sums");
  const editor = screen.getByRole("textbox", { name: "Code" });
  await expect.element(editor).toHaveValue(EXERCISE);

  await editor.fill('console.log("sum", 1 + 2);\nthrow new Error("not yet");');
  // The sandboxed preview is cross-origin: hovering is how a test waits for its output.
  await page.frameLocator(screen.getByTitle("Preview")).getByText("sum 3").hover();
  await screen.getByRole("button", { name: "Submit code" }).click();

  await expect.element(screen.getByText("You submitted")).toBeVisible();
  const feedback = screen.getByText(/total\s*never changes/);
  await expect.element(feedback).toBeVisible();
  const cell = screen.getByRole("textbox", { name: "Code" });
  await expect.element(cell).toHaveValue('console.log("sum", 1 + 2);\nthrow new Error("not yet");');
  expect(feedback.element().compareDocumentPosition(cell.element())).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  );
  const submission = chats[1]?.messages.at(-1)?.content ?? "";
  expect(submission).toContain('throw new Error("not yet");');
  expect(submission).toContain("not yet");
  expect(submission).toContain("[log] sum 3");
});

test("keeps the lesson with the snippet across reloads", async () => {
  mockTutorApi([replyWith("Loops repeat code.")]);
  const screen = await renderTypeScriptLesson();
  await ask(screen, "What is a loop?");
  await expect.element(screen.getByText("Loops repeat code.")).toBeVisible();

  // A new key remounts the workspace, which reads the snippets back from storage.
  await screen.rerender(workspace("reloaded"));
  await expect.element(screen.getByText("What is a loop?")).toBeVisible();
  await expect.element(screen.getByText("Loops repeat code.")).toBeVisible();
});

test("stops a streaming reply and keeps what arrived", async () => {
  mockTutorApi([(_, signal) => sse([delta("Half an ans")], signal, true)]);
  const screen = await renderTypeScriptLesson();
  await ask(screen, "Explain closures");
  await expect.element(screen.getByText("Half an ans")).toBeVisible();

  await screen.getByRole("button", { name: "Stop" }).click();

  await expect.element(screen.getByRole("button", { name: "Ask" })).toBeVisible();
  await expect.element(screen.getByText("Half an ans")).toBeVisible();
  await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
});

test("explains a missing key", async () => {
  mockTutorApi([() => Response.json({ error: "missing-token" }, { status: 401 })]);
  const screen = await renderTypeScriptLesson();
  await ask(screen, "Hello?");
  await expect
    .element(screen.getByRole("alert"))
    .toHaveTextContent("Add your OpenRouter key in the Tutor menu to ask the tutor.");
});

test("remembers the chosen model", async () => {
  const chats = mockTutorApi([replyWith("Hi.")]);
  const [, other] = modelsFor("free").models;
  if (!other) throw new Error("The free tier needs at least two models");
  const screen = await renderTypeScriptLesson();

  await screen.getByRole("button", { name: modelsFor("free").models[0]?.label }).click();
  await page.getByRole("menuitemradio", { name: other.label }).click();
  await ask(screen, "Hello");

  await expect.element(screen.getByText("Hi.")).toBeVisible();
  expect(chats[0]?.model).toBe(other.id);
  expect(localStorage.getItem("polymath:tutor-model")).toBe(JSON.stringify(other.id));
});

test("disables the composer when the tutor API is unavailable", async () => {
  mockTutorApi([], new Response("Not found", { status: 404 }));
  const screen = await renderTypeScriptLesson();
  const composer = screen.getByRole("textbox", { name: "Ask the tutor" });
  await expect.element(composer).toBeDisabled();
  await expect.element(composer).toHaveAttribute("placeholder", "The tutor is unavailable.");
});
