/** The Markdown a tutor reply may use, parsed into data so the UI never renders model output as HTML. */
export type Inline =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "emphasis"; children: Inline[] };

export type Block =
  | { type: "heading"; children: Inline[] }
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "code"; info: string; code: string };

/** The fence info that marks a code block as the exercise the learner works on next. */
export const EXERCISE_INFO = "exercise";

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*(\S*)/;
const HEADING = /^ {0,3}#{1,6}\s+(.*?)\s*#*\s*$/;
const LIST_ITEM = /^\s*(?:([-*+])|\d{1,9}[.)])\s+(.*)$/;

const isBlank = (line: string) => line.trim() === "";

function closesFence(line: string, marker: string) {
  const closing = line.trim();
  return closing.length >= marker.length && closing === (marker[0] ?? "").repeat(closing.length);
}

function startsBlock(line: string) {
  return FENCE.test(line) || HEADING.test(line) || LIST_ITEM.test(line);
}

function pushText(inlines: Inline[], text: string) {
  const last = inlines.at(-1);
  if (last?.type === "text") last.text += text;
  else if (text) inlines.push({ type: "text", text });
}

const MARKERS = ["`", "**", "*", "_"] as const;

type Marker = (typeof MARKERS)[number];

const isWordChar = (char: string | undefined) => char !== undefined && /\w/.test(char);

/** Where the span opened by `marker` at `index` closes, or -1. Spans are never empty. */
function spanEnd(text: string, index: number, marker: Marker): number {
  const start = index + marker.length;
  if (marker !== "`" && /\s/.test(text[start] ?? " ")) return -1;
  // An underscore inside a word, as in snake_case, is not emphasis.
  if (marker === "_" && isWordChar(text[index - 1])) return -1;
  for (let end = text.indexOf(marker, start + 1); end !== -1; end = text.indexOf(marker, end + 1)) {
    if (marker !== "_" || !isWordChar(text[end + 1])) return end;
  }
  return -1;
}

export function parseInline(text: string): Inline[] {
  const inlines: Inline[] = [];
  let index = 0;
  while (index < text.length) {
    const marker = MARKERS.find((candidate) => text.startsWith(candidate, index));
    const end = marker ? spanEnd(text, index, marker) : -1;
    if (!marker || end === -1) {
      pushText(inlines, text[index] ?? "");
      index += 1;
      continue;
    }
    const inner = text.slice(index + marker.length, end);
    if (marker === "`") inlines.push({ type: "code", text: inner });
    else if (marker === "**") inlines.push({ type: "strong", children: parseInline(inner) });
    else inlines.push({ type: "emphasis", children: parseInline(inner) });
    index = end + marker.length;
  }
  return inlines;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;
  const current = () => lines[index] ?? "";

  while (index < lines.length) {
    const line = current();
    const fence = FENCE.exec(line);
    const heading = HEADING.exec(line);
    const item = LIST_ITEM.exec(line);

    if (fence) {
      const [, marker = "```", info = ""] = fence;
      const code: string[] = [];
      index += 1;
      // An unclosed fence runs to the end, so a reply streaming in shows its code as it arrives.
      while (index < lines.length && !closesFence(current(), marker)) {
        code.push(current());
        index += 1;
      }
      index += 1;
      // Models sometimes leave a stray fence after a block; a block without code shows nothing.
      if (!code.every(isBlank)) blocks.push({ type: "code", info, code: code.join("\n") });
    } else if (heading) {
      blocks.push({ type: "heading", children: parseInline(heading[1] ?? "") });
      index += 1;
    } else if (item) {
      const ordered = item[1] === undefined;
      const items: string[] = [];
      while (index < lines.length && !isBlank(current())) {
        const next = LIST_ITEM.exec(current());
        if (next && (next[1] === undefined) !== ordered) break;
        if (next) items.push(next[2] ?? "");
        else if (startsBlock(current())) break;
        else items.push(`${items.pop() ?? ""} ${current().trim()}`);
        index += 1;
      }
      blocks.push({ type: "list", ordered, items: items.map(parseInline) });
    } else if (isBlank(line)) {
      index += 1;
    } else {
      const paragraph: string[] = [];
      while (index < lines.length && !isBlank(current()) && !startsBlock(current())) {
        paragraph.push(current().trim());
        index += 1;
      }
      blocks.push({ type: "paragraph", children: parseInline(paragraph.join(" ")) });
    }
  }
  return blocks;
}

/** The code of the reply's last exercise block, if it has one. */
export function findExercise(blocks: readonly Block[]): string | undefined {
  return blocks.findLast(
    (block): block is Extract<Block, { type: "code" }> =>
      block.type === "code" && block.info === EXERCISE_INFO,
  )?.code;
}
