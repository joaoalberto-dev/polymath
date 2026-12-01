import * as fc from "fast-check";
import { expect, test } from "vitest";
import { decodeShare, encodeShare, withHash } from "./share";

test("property: a shared snippet survives the URL hash round trip", () => {
  fc.assert(
    fc.property(fc.string({ unit: "grapheme" }), fc.string({ unit: "grapheme" }), (title, code) => {
      const hash = encodeShare({ title, code });
      expect(hash).toMatch(/^[\w-]*$/);
      expect(decodeShare(`#${hash}`)).toEqual({ title, code });
    }),
  );
});

test("ignores hashes that are not shared snippets", () => {
  expect(decodeShare("")).toBeUndefined();
  expect(decodeShare("#not base64!")).toBeUndefined();
  expect(decodeShare(btoa("{not json"))).toBeUndefined();
  expect(decodeShare(btoa(JSON.stringify({ title: "x" })))).toBeUndefined();
  expect(decodeShare(btoa("\xff\xfe"))).toBeUndefined();
});

test("keeps only the shared fields", () => {
  const hash = btoa(JSON.stringify({ title: "t", code: "c", id: "x" }));
  expect(decodeShare(hash)).toEqual({ title: "t", code: "c" });
});

test("sets or removes the URL hash", () => {
  expect(withHash("https://polymath.dev/?a=1", "abc")).toBe("https://polymath.dev/?a=1#abc");
  expect(withHash("https://polymath.dev/#abc", "")).toBe("https://polymath.dev/");
});
