/** Rebuilds a function from its source, the way the preview document ships it to the iframe. */
export function reviveFromSource<T extends (...args: never[]) => unknown>(fn: T): T {
  const revived: unknown = new Function(`return (${fn.toString()})`)();
  if (typeof revived !== "function") throw new Error(`${fn.name} did not revive to a function`);
  return revived as T;
}
