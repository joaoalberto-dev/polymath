import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { createCExecutor, createLineWriter, createWasiRunner } from "./runtime";
import { reviveFromSource } from "@/test/revive-from-source";

function writeInChunks(text: string, cuts: number[]) {
  const lines: string[] = [];
  const writer = createLineWriter((line) => lines.push(line));
  const bytes = new TextEncoder().encode(text);
  const offsets = [...new Set([0, ...cuts.map((cut) => cut % (bytes.length + 1)), bytes.length])];
  offsets.sort((a, b) => a - b);
  for (const [i, start] of offsets.entries()) writer.write(bytes.slice(start, offsets[i + 1]));
  writer.flush();
  return lines;
}

describe("createLineWriter", () => {
  test("property: emits the text's lines however the bytes are chunked", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), fc.array(fc.nat()), (text, cuts) => {
        const lines = text.split("\n");
        if (lines.at(-1) === "") lines.pop();
        expect(writeInChunks(text, cuts)).toEqual(lines);
      }),
    );
  });

  test("emits a last line that has no newline only on flush", () => {
    const lines: string[] = [];
    const writer = createLineWriter((line) => lines.push(line));
    writer.write(new TextEncoder().encode("a\nb"));
    expect(lines).toEqual(["a"]);
    writer.flush();
    writer.flush();
    expect(lines).toEqual(["a", "b"]);
  });
});

test("the functions shipped to the iframe can be rebuilt from their source", () => {
  for (const fn of [createCExecutor, createLineWriter, createWasiRunner]) {
    expect(typeof reviveFromSource(fn)).toBe("function");
  }
});
