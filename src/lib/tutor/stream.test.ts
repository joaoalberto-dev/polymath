import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { finishSse, readSseChunk, type StreamEvent } from "./stream";

const delta = (content: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

function readAll(chunks: readonly string[]): StreamEvent[] {
  let pending = "";
  const events: StreamEvent[] = [];
  for (const chunk of chunks) {
    const state = readSseChunk(pending, chunk);
    pending = state.pending;
    events.push(...state.events);
  }
  return [...events, ...finishSse(pending)];
}

const textOf = (events: readonly StreamEvent[]) =>
  events.map((event) => (event.type === "text" ? event.text : "")).join("");

describe("tutor stream", () => {
  test("reads text deltas and the end of the stream", () => {
    expect(readAll([delta("Hel"), delta("lo"), "data: [DONE]\n\n"])).toEqual([
      { type: "text", text: "Hel" },
      { type: "text", text: "lo" },
      { type: "done" },
    ]);
  });

  test("ignores comments, empty deltas, other fields and malformed data", () => {
    const stream = [
      ": OPENROUTER PROCESSING\n\n",
      `data: ${JSON.stringify({ choices: [{ delta: { role: "assistant" } }] })}\n\n`,
      `data: ${JSON.stringify({ choices: [] })}\n\n`,
      "data: 42\n\n",
      "data: {not json\n\n",
      "event: ping\n\n",
      delta(""),
      delta("ok"),
    ];
    expect(readAll(stream)).toEqual([{ type: "text", text: "ok" }]);
  });

  test("reports an error sent inside the stream", () => {
    const error = `data: ${JSON.stringify({ error: { message: "boom" } })}\n\n`;
    expect(readAll([delta("a"), error])).toEqual([{ type: "text", text: "a" }, { type: "error" }]);
  });

  test("reads CRLF lines and a last line without a newline", () => {
    expect(readAll([delta("a").replaceAll("\n", "\r\n"), "data: [DONE]"])).toEqual([
      { type: "text", text: "a" },
      { type: "done" },
    ]);
  });

  test("property: splitting the stream into any chunks yields the same text", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, unit: "grapheme" }), { maxLength: 8 }),
        fc.array(fc.nat(), { maxLength: 6 }),
        fc.boolean(),
        (pieces, cuts, crlf) => {
          const newline = crlf ? "\r\n" : "\n";
          const stream = pieces.map(delta).join("").replaceAll("\n", newline);
          const positions = [...new Set(cuts.map((cut) => cut % (stream.length + 1)))].toSorted(
            (a, b) => a - b,
          );
          const bounds = [0, ...positions, stream.length];
          const chunks = bounds.slice(1).map((end, index) => stream.slice(bounds[index], end));
          expect(textOf(readAll(chunks))).toBe(pieces.join(""));
        },
      ),
    );
  });
});
