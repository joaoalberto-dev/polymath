import type { Theme } from "./theme";

export type PreviewMessage =
  | { type: "run"; code: string }
  | { type: "error"; message: string }
  | { type: "console"; visible: boolean }
  | { type: "theme"; theme: Theme };

export type PreviewEvent = { type: "ready" } | { type: "console-count"; count: number };

/** Serialized into the preview iframe: it must not reference anything outside its body. */
export function isPreviewMessage(value: unknown): value is PreviewMessage {
  if (typeof value !== "object" || value === null || !("type" in value)) return false;
  switch (value.type) {
    case "run":
      return "code" in value && typeof value.code === "string";
    case "error":
      return "message" in value && typeof value.message === "string";
    case "console":
      return "visible" in value && typeof value.visible === "boolean";
    case "theme":
      return "theme" in value && (value.theme === "light" || value.theme === "dark");
    default:
      return false;
  }
}

export function isPreviewEvent(value: unknown): value is PreviewEvent {
  if (typeof value !== "object" || value === null || !("type" in value)) return false;
  switch (value.type) {
    case "ready":
      return true;
    case "console-count":
      return "count" in value && typeof value.count === "number";
    default:
      return false;
  }
}
