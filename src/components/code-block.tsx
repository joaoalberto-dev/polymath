import { highlight } from "@tanstack/highlight";
import { cn } from "@/lib/utils";

type CodeBlockProps = { code: string; grammar: string; label?: string; className?: string };

/** Read-only code, highlighted like the editor. */
export function CodeBlock({ code, grammar, label, className }: CodeBlockProps) {
  const html = highlight(code, { lang: grammar }).html;
  return (
    <figure
      className={cn("overflow-hidden rounded-lg border bg-card font-mono text-[13px]/6", className)}
    >
      {label && (
        <figcaption className="border-b px-4 py-1.5 font-sans text-xs font-medium text-muted-foreground">
          {label}
        </figcaption>
      )}
      <div
        className="overflow-x-auto px-4 py-3 [&_pre]:m-0 [&_pre]:w-max [&_pre]:font-[inherit]"
        // oxlint-disable-next-line react/no-danger -- output of the highlighter, which escapes the code
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </figure>
  );
}
