"use client";

import { highlight } from "@tanstack/highlight";
import { cn } from "@/lib/utils";

type CodeEditorProps = {
  value: string;
  onValueChange: (value: string) => void;
  language?: string;
  tabSize?: number;
  label?: string;
  className?: string;
};

/**
 * Minimal code editor: a transparent textarea layered over syntax-highlighted code.
 * Both layers share font, padding and line height, so the caret lines up with the colored text.
 */
export function CodeEditor({
  value,
  onValueChange,
  language = "tsx",
  tabSize = 2,
  label = "Code",
  className,
}: CodeEditorProps) {
  // A trailing newline would collapse in <pre>, so pad it to keep both layers the same height.
  const html = highlight(value.endsWith("\n") ? `${value} ` : value, { lang: language }).html;
  const indent = " ".repeat(tabSize);

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const textarea = event.currentTarget;
    if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (
        event.shiftKey ||
        textarea.value.slice(textarea.selectionStart, textarea.selectionEnd).includes("\n")
      ) {
        shiftLines(textarea, event.shiftKey ? -1 : 1, indent);
      } else {
        insertText(textarea, indent);
      }
    } else if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const { value: text, selectionStart } = textarea;
      const lineStart = text.lastIndexOf("\n", selectionStart - 1) + 1;
      const currentIndent = /^[ \t]*/.exec(text.slice(lineStart, selectionStart))?.[0] ?? "";
      const before = text[selectionStart - 1];
      const after = text[textarea.selectionEnd];
      const opens = before !== undefined && "{([".includes(before);
      if (opens && after !== undefined && after === { "{": "}", "(": ")", "[": "]" }[before]) {
        // Cursor between a pair of brackets: put the closing one on its own line.
        insertText(textarea, `\n${currentIndent}${indent}\n${currentIndent}`);
        const caret = selectionStart + 1 + currentIndent.length + indent.length;
        textarea.setSelectionRange(caret, caret);
      } else {
        insertText(textarea, `\n${currentIndent}${opens ? indent : ""}`);
      }
    } else if (event.key === "Escape") {
      textarea.blur();
    }
  }

  return (
    <div
      data-slot="code-editor"
      className={cn(
        "relative overflow-auto bg-(--th-background) font-mono text-[13px]/6",
        className,
      )}
    >
      <div className="relative min-h-full w-max min-w-full">
        <div
          aria-hidden
          className="pointer-events-none p-4 [&_pre]:m-0 [&_pre]:font-[inherit] [&_pre]:[tab-size:var(--tab-size)]"
          style={{ "--tab-size": tabSize } as React.CSSProperties}
          // oxlint-disable-next-line react/no-danger -- output of the highlighter, which escapes the code
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <textarea
          aria-label={label}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          className="absolute inset-0 resize-none overflow-hidden bg-transparent p-4 font-[inherit] whitespace-pre text-transparent caret-(--th-token) outline-none selection:bg-blue-500/25"
          style={{ tabSize }}
        />
      </div>
    </div>
  );
}

/** Inserts text at the selection, keeping the browser's undo history intact. */
function insertText(textarea: HTMLTextAreaElement, text: string) {
  // execCommand is deprecated but still the only way to edit a textarea with native undo/redo.
  if (!document.execCommand("insertText", false, text)) {
    textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, "end");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

/** Indents (direction 1) or outdents (direction -1) every line touched by the selection. */
function shiftLines(textarea: HTMLTextAreaElement, direction: 1 | -1, indent: string) {
  const { value, selectionStart, selectionEnd } = textarea;
  const blockStart = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const endsAtLineStart = selectionEnd > selectionStart && value[selectionEnd - 1] === "\n";
  const lastLineEnd = value.indexOf("\n", endsAtLineStart ? selectionEnd - 1 : selectionEnd);
  const blockEnd = lastLineEnd === -1 ? value.length : lastLineEnd;
  const lines = value.slice(blockStart, blockEnd).split("\n");

  let firstDelta = 0;
  let totalDelta = 0;
  const shifted = lines.map((line, index) => {
    let next = line;
    if (direction === 1) {
      next = line.length > 0 ? indent + line : line;
    } else {
      const removable = /^(\t| {1,})/.exec(line)?.[0] ?? "";
      next = line.slice(Math.min(removable.length, removable === "\t" ? 1 : indent.length));
    }
    const delta = next.length - line.length;
    if (index === 0) firstDelta = delta;
    totalDelta += delta;
    return next;
  });

  textarea.setSelectionRange(blockStart, blockEnd);
  insertText(textarea, shifted.join("\n"));
  textarea.setSelectionRange(
    Math.max(blockStart, selectionStart + firstDelta),
    Math.max(blockStart, selectionEnd + totalDelta),
  );
}
