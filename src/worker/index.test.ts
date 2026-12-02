import { expect, test } from "vitest";
import worker from "./index";

test("serves the tutor API", async () => {
  const response = await worker.fetch(new Request("https://polymath.test/api/tutor/token"));
  expect(await response.json()).toEqual({ configured: false });
});
