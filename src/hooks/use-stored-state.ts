import { useEffect, useState } from "react";
import { type Guard, readStored, writeStored } from "@/lib/storage";

export function useStoredState<T>(key: string, initial: T, isValid: Guard<T>) {
  const [value, setValue] = useState<T>(() => readStored(localStorage, key, isValid) ?? initial);

  useEffect(() => writeStored(localStorage, key, value), [key, value]);

  return [value, setValue] as const;
}
