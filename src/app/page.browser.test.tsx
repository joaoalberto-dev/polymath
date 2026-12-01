import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import Page from "./page";

test("renders the heading", async () => {
  const screen = await render(<Page />);
  await expect.element(screen.getByRole("heading", { level: 1 })).toBeVisible();
});
