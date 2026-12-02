import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TutorSettings } from "./tutor-settings";

type Route = (init: RequestInit | undefined) => Response;

function mockTutorApi(routes: Partial<Record<"GET" | "PUT" | "DELETE", Route>>) {
  return vi.spyOn(window, "fetch").mockImplementation(async (_, init) => {
    const route = routes[(init?.method ?? "GET") as keyof typeof routes];
    if (!route) throw new Error(`Unexpected ${init?.method ?? "GET"}`);
    return route(init);
  });
}

async function openSettings() {
  const screen = await render(
    <SidebarProvider>
      <TutorSettings />
    </SidebarProvider>,
  );
  await screen.getByRole("button", { name: "Tutor" }).click();
  return screen;
}

afterEach(() => {
  vi.restoreAllMocks();
});

test("saves a key and then offers to remove it", async () => {
  let configured = false;
  const fetch = mockTutorApi({
    GET: () => Response.json({ configured }),
    PUT: () => {
      configured = true;
      return new Response(null, { status: 204 });
    },
    DELETE: () => {
      configured = false;
      return new Response(null, { status: 204 });
    },
  });
  await openSettings();

  const input = page.getByLabelText("OpenRouter API key");
  await expect.element(input).toHaveAttribute("type", "password");
  const save = page.getByRole("button", { name: "Save key" });
  await expect.element(save).toBeDisabled();

  await input.fill("sk-or-v1-abc");
  await save.click();
  await expect.element(page.getByText("An OpenRouter key is saved in this browser.")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/api/tutor/token",
    expect.objectContaining({ method: "PUT", body: JSON.stringify({ token: "sk-or-v1-abc" }) }),
  );

  await page.getByRole("button", { name: "Remove key" }).click();
  await expect.element(page.getByLabelText("OpenRouter API key")).toHaveValue("");
});

test("explains a rejected key", async () => {
  mockTutorApi({
    GET: () => Response.json({ configured: false }),
    PUT: () => Response.json({ error: "invalid-token" }, { status: 422 }),
  });
  await openSettings();

  const input = page.getByLabelText("OpenRouter API key");
  await input.fill("sk-or-v1-wrong");
  await page.getByRole("button", { name: "Save key" }).click();

  await expect.element(page.getByText("OpenRouter did not accept this key.")).toBeVisible();
  await expect.element(input).toHaveAttribute("aria-invalid", "true");
  await expect.element(input).toHaveValue("");
});

test("shows a saved key when opened", async () => {
  mockTutorApi({ GET: () => Response.json({ configured: true }) });
  await openSettings();
  await expect.element(page.getByRole("button", { name: "Remove key" })).toBeVisible();
});

test("keeps the key when removing it fails", async () => {
  mockTutorApi({
    GET: () => Response.json({ configured: true }),
    DELETE: () => new Response(null, { status: 500 }),
  });
  await openSettings();
  await page.getByRole("button", { name: "Remove key" }).click();
  await expect.element(page.getByRole("button", { name: "Remove key" })).toBeEnabled();
});

test("reports an unreachable tutor API", async () => {
  mockTutorApi({ GET: () => new Response("not found", { status: 404 }) });
  await openSettings();
  await expect.element(page.getByText("The tutor API is unavailable.")).toBeVisible();
});
