import { readStored } from "./storage";

export type Theme = "light" | "dark";

export type ThemePreference = Theme | "system";

export const THEME_STORAGE_KEY = "polymath:theme";

export const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";

const PREFERENCE_CYCLE: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

/*
 * isThemePreference, resolveTheme and applyTheme are also serialized into THEME_SCRIPT, so each
 * must not reference anything outside its own body.
 */

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): Theme {
  if (preference !== "system") return preference;
  return systemPrefersDark ? "dark" : "light";
}

export function applyTheme(root: HTMLElement, theme: Theme): void {
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function nextThemePreference(preference: ThemePreference): ThemePreference {
  return PREFERENCE_CYCLE[preference];
}

/** Runs before the first paint, so a stored dark theme never flashes light. */
export const THEME_SCRIPT = `try{(${applyTheme})(document.documentElement,(${resolveTheme})((${readStored})(localStorage,${JSON.stringify(THEME_STORAGE_KEY)},${isThemePreference})??"system",matchMedia(${JSON.stringify(DARK_SCHEME_QUERY)}).matches))}catch{}`;
