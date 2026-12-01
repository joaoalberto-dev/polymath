import { useEffect, useSyncExternalStore } from "react";
import { useStoredState } from "@/hooks/use-stored-state";
import {
  applyTheme,
  DARK_SCHEME_QUERY,
  isThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

function subscribeToSystemScheme(onChange: () => void) {
  const query = matchMedia(DARK_SCHEME_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const systemPrefersDark = () => matchMedia(DARK_SCHEME_QUERY).matches;

export function useTheme() {
  const [preference, setPreference] = useStoredState<ThemePreference>(
    THEME_STORAGE_KEY,
    "system",
    isThemePreference,
  );
  const prefersDark = useSyncExternalStore(subscribeToSystemScheme, systemPrefersDark, () => false);
  const theme = resolveTheme(preference, prefersDark);

  useEffect(() => applyTheme(document.documentElement, theme), [theme]);

  return { preference, setPreference, theme };
}
