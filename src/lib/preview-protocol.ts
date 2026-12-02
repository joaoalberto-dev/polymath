import type { Theme } from "./theme";

export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug";

export type ConsoleLine = { level: ConsoleLevel; text: string };

/** What the last run left in the preview, for the tutor to read. */
export type RunReport = { error: string | null; console: ConsoleLine[] };

export type PreviewMessage =
  | { type: "run"; code: string }
  | { type: "report" }
  | { type: "error"; message: string }
  | { type: "console"; visible: boolean }
  | { type: "theme"; theme: Theme };

export type PreviewEvent =
  | { type: "ready" }
  | { type: "console-count"; count: number }
  | { type: "report"; report: RunReport };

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
    case "report":
      return true;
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
    case "report":
      return "report" in value && isRunReport(value.report);
    default:
      return false;
  }
}

const CONSOLE_LEVELS: readonly string[] = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
] satisfies ConsoleLevel[];

function isConsoleLine(value: unknown): value is ConsoleLine {
  return (
    typeof value === "object" &&
    value !== null &&
    "level" in value &&
    typeof value.level === "string" &&
    CONSOLE_LEVELS.includes(value.level) &&
    "text" in value &&
    typeof value.text === "string"
  );
}

export function isRunReport(value: unknown): value is RunReport {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    (value.error === null || typeof value.error === "string") &&
    "console" in value &&
    Array.isArray(value.console) &&
    value.console.every(isConsoleLine)
  );
}
