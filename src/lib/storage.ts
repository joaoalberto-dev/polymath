export type Guard<T> = (value: unknown) => value is T;

export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export function readStored<T>(
  storage: KeyValueStorage,
  key: string,
  isValid: Guard<T>,
): T | undefined {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? "null");
    return isValid(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Full or unavailable storage must not break the app: the value stays in memory.
  }
}
