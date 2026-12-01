import * as fc from "fast-check";
import { expect, test } from "vitest";
import { LANGUAGES } from "./languages";
import { decodeShare, encodeShare, withHash } from "./share";

const languageId = fc.constantFrom(...Object.values(LANGUAGES).map((language) => language.id));

test("property: a shared snippet survives the URL hash round trip", () => {
  fc.assert(
    fc.property(
      fc.string({ unit: "grapheme" }),
      languageId,
      fc.string({ unit: "grapheme" }),
      (title, language, code) => {
        const hash = encodeShare({ title, language, code });
        expect(hash).toMatch(/^[\w-]*$/);
        expect(decodeShare(`#${hash}`)).toEqual({ title, language, code });
      },
    ),
  );
});

test("ignores hashes that are not shared snippets", () => {
  expect(decodeShare("")).toBeUndefined();
  expect(decodeShare("#not base64!")).toBeUndefined();
  expect(decodeShare(btoa("{not json"))).toBeUndefined();
  expect(decodeShare(btoa(JSON.stringify({ title: "x" })))).toBeUndefined();
  expect(decodeShare(btoa("\xff\xfe"))).toBeUndefined();
  expect(decodeShare(btoa(JSON.stringify({ title: "t", language: "cobol", code: "c" })))).toBe(
    undefined,
  );
});

test("opens links shared before snippets had a language as React", () => {
  const hash = btoa(JSON.stringify({ title: "t", code: "c" }));
  expect(decodeShare(hash)).toEqual({ title: "t", language: "react", code: "c" });
});

test("keeps only the shared fields", () => {
  const hash = btoa(JSON.stringify({ title: "t", code: "c", id: "x" }));
  expect(decodeShare(hash)).toEqual({ title: "t", language: "react", code: "c" });
});

test("sets or removes the URL hash", () => {
  expect(withHash("https://polymath.dev/?a=1", "abc")).toBe("https://polymath.dev/?a=1#abc");
  expect(withHash("https://polymath.dev/#abc", "")).toBe("https://polymath.dev/");
});
