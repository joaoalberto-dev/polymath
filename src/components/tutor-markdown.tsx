import { CodeBlock } from "@/components/code-block";
import { type Block, EXERCISE_INFO, type Inline, parseMarkdown } from "@/lib/tutor/markdown";

function InlineContent({ inlines }: { inlines: readonly Inline[] }) {
  return inlines.map((inline, index) => {
    switch (inline.type) {
      case "text":
        return inline.text;
      case "code":
        return (
          <code key={index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
            {inline.text}
          </code>
        );
      case "strong":
        return (
          <strong key={index} className="font-semibold">
            <InlineContent inlines={inline.children} />
          </strong>
        );
      case "emphasis":
        return (
          <em key={index}>
            <InlineContent inlines={inline.children} />
          </em>
        );
    }
  });
}

function BlockContent({ block, grammar }: { block: Block; grammar: string }) {
  switch (block.type) {
    case "heading":
      return (
        <p className="font-semibold">
          <InlineContent inlines={block.children} />
        </p>
      );
    case "paragraph":
      return (
        <p>
          <InlineContent inlines={block.children} />
        </p>
      );
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List className={block.ordered ? "list-decimal pl-5" : "list-disc pl-5"}>
          {block.items.map((item, index) => (
            <li key={index} className="pl-1">
              <InlineContent inlines={item} />
            </li>
          ))}
        </List>
      );
    }
    case "code":
      return (
        <CodeBlock
          code={block.code}
          grammar={grammar}
          label={block.info === EXERCISE_INFO ? "Exercise" : undefined}
        />
      );
  }
}

/** A tutor reply, rendered from parsed Markdown so model output never becomes HTML. */
export function TutorMarkdown({ text, grammar }: { text: string; grammar: string }) {
  return (
    <div className="flex flex-col gap-3">
      {parseMarkdown(text).map((block, index) => (
        <BlockContent key={index} block={block} grammar={grammar} />
      ))}
    </div>
  );
}
