import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { memoryStorage } from "@/test/memory-storage";
import { writeStored } from "./storage";
import {
  isThemePreference,
  nextThemePreference,
  resolveTheme,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "./theme";

const preference = fc.constantFrom<ThemePreference>("light", "dark", "system");

function fakeRoot() {
  const classes = new Set<string>();
  return {
    classes,
    classList: {
      toggle: (name: string, force: boolean) =>
        void (force ? classes.add(name) : classes.delete(name)),
    },
    style: { colorScheme: "" },
  };
}

function runThemeScript(stored: string | undefined, systemPrefersDark: boolean) {
  const root = fakeRoot();
  const storage = memoryStorage(stored === undefined ? {} : { [THEME_STORAGE_KEY]: stored });
  const matchMedia = () => ({ matches: systemPrefersDark });
  new Function("document", "localStorage", "matchMedia", THEME_SCRIPT)(
    { documentElement: root },
    storage,
    matchMedia,
  );
  return root;
}

describe("theme", () => {
  test("property: an explicit preference wins over the system setting", () => {
    fc.assert(
      fc.property(fc.constantFrom("light", "dark"), fc.boolean(), (theme, systemPrefersDark) => {
        expect(resolveTheme(theme, systemPrefersDark)).toBe(theme);
      }),
    );
  });

  test("system preference follows the system setting", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  test("property: cycling visits every preference and returns to the start", () => {
    fc.assert(
      fc.property(preference, (start) => {
        const second = nextThemePreference(start);
        const third = nextThemePreference(second);
        expect(new Set([start, second, third]).size).toBe(3);
        expect(nextThemePreference(third)).toBe(start);
      }),
    );
  });

  test("property: only the three preferences pass the guard", () => {
    fc.assert(
      fc.property(fc.anything(), (value) => {
        expect(isThemePreference(value)).toBe(
          value === "light" || value === "dark" || value === "system",
        );
      }),
    );
  });

  test("property: the inline script applies the stored preference", () => {
    fc.assert(
      fc.property(preference, fc.boolean(), (stored, systemPrefersDark) => {
        const storage = memoryStorage();
        writeStored(storage, THEME_STORAGE_KEY, stored);
        const root = runThemeScript(
          storage.getItem(THEME_STORAGE_KEY) ?? undefined,
          systemPrefersDark,
        );
        const theme = resolveTheme(stored, systemPrefersDark);
        expect(root.classes.has("dark")).toBe(theme === "dark");
        expect(root.style.colorScheme).toBe(theme);
      }),
    );
  });

  test("the inline script falls back to the system setting for missing or invalid values", () => {
    expect(runThemeScript(undefined, true).style.colorScheme).toBe("dark");
    expect(runThemeScript('"purple"', false).style.colorScheme).toBe("light");
    expect(runThemeScript("{not json", true).style.colorScheme).toBe("dark");
  });

  test("the inline script never throws when storage is unavailable", () => {
    expect(() =>
      new Function("document", "localStorage", "matchMedia", THEME_SCRIPT)(
        { documentElement: fakeRoot() },
        undefined,
        undefined,
      ),
    ).not.toThrow();
  });
});
