import { useEffect, useState } from "react";

/**
 * `useState` persisted to localStorage. Only call it from browser-only components: the initial
 * value is read synchronously from storage. Stored values failing `isValid` fall back to `initial`.
 */
export function useStoredState<T>(
  key: string,
  initial: T,
  isValid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      return isValid(stored) ? stored : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or unavailable: keep working in memory.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
