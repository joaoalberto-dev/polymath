import { expect, test } from "vitest";
import worker from "./index";

const chat = (env: unknown) =>
  worker.fetch(
    new Request("https://polymath.test/api/tutor/chat", {
      method: "POST",
      headers: {
        "Sec-Fetch-Site": "same-origin",
        Cookie: "__Secure-polymath-openrouter=sk-or-v1-a",
      },
      body: JSON.stringify({ model: "openai/gpt-5", messages: [{ role: "user", content: "Hi" }] }),
    }),
    env,
  );

test("serves the tutor API", async () => {
  const response = await worker.fetch(new Request("https://polymath.test/api/tutor/token"), {});
  expect(await response.json()).toEqual({ configured: false });
});

test("limits the tutor to free models when MODEL_TIER is free", async () => {
  expect(await (await chat({ MODEL_TIER: "free" })).json()).toEqual({ error: "model-not-allowed" });
});
