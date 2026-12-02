/** What one Server-Sent Event of an OpenRouter chat stream means for the reply. */
export type StreamEvent = { type: "text"; text: string } | { type: "done" } | { type: "error" };

export type SseState = { pending: string; events: StreamEvent[] };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function parseData(data: string): StreamEvent | undefined {
  if (data === "[DONE]") return { type: "done" };
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return undefined;
  }
  if (!isRecord(payload)) return undefined;
  if ("error" in payload) return { type: "error" };
  const [choice] = Array.isArray(payload.choices) ? payload.choices : [];
  const delta: unknown = isRecord(choice) ? choice.delta : undefined;
  const text = isRecord(delta) ? delta.content : undefined;
  return typeof text === "string" && text.length > 0 ? { type: "text", text } : undefined;
}

function parseLine(line: string): StreamEvent | undefined {
  if (!line.startsWith("data:")) return undefined;
  return parseData(line.slice("data:".length).trim());
}

/** Feeds one chunk of the stream; a line split across chunks waits in `pending` for the rest. */
export function readSseChunk(pending: string, chunk: string): SseState {
  const lines = (pending + chunk).split(/\r?\n/);
  const rest = lines.pop() ?? "";
  const events = lines.flatMap((line) => {
    const event = parseLine(line);
    return event ? [event] : [];
  });
  return { pending: rest, events };
}

/** Reads what is left once the stream ends without a final newline. */
export function finishSse(pending: string): StreamEvent[] {
  const event = parseLine(pending);
  return event ? [event] : [];
}
