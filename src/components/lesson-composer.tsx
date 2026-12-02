"use client";

import { ArrowUpIcon, CheckIcon, ChevronDownIcon, SquareIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TutorModels } from "@/hooks/use-tutor-models";

type LessonComposerProps = {
  models: TutorModels;
  busy: boolean;
  canSubmit: boolean;
  onAsk: (question: string) => void;
  onSubmit: () => void;
  onStop: () => void;
};

/** Where the learner asks the tutor a question or hands in their code. */
export function LessonComposer({
  models,
  busy,
  canSubmit,
  onAsk,
  onSubmit,
  onStop,
}: LessonComposerProps) {
  const [draft, setDraft] = useState("");
  const ready = models.status === "ready";
  const question = draft.trim();

  function ask(event?: FormEvent) {
    event?.preventDefault();
    if (!ready || busy || !question) return;
    onAsk(question);
    setDraft("");
  }

  return (
    <form onSubmit={ask} className="flex flex-col gap-1 p-2">
      <textarea
        aria-label="Ask the tutor"
        rows={1}
        value={draft}
        disabled={!ready}
        placeholder={
          models.status === "unavailable" ? "The tutor is unavailable." : "Ask the tutor…"
        }
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            ask();
          }
        }}
        className="field-sizing-content max-h-40 min-h-9 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
      />
      <div className="flex items-center gap-2">
        {models.status === "ready" && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="xs" className="text-muted-foreground" />}
            >
              {models.selected.label}
              <ChevronDownIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Model</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={models.selected.id}
                  onValueChange={(id: string) => models.select(id)}
                >
                  {models.models.map((model) => (
                    <DropdownMenuRadioItem key={model.id} value={model.id}>
                      {model.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <div className="ml-auto flex items-center gap-2">
          {busy ? (
            <Button type="button" variant="outline" size="sm" onClick={onStop}>
              <SquareIcon />
              Stop
            </Button>
          ) : (
            <>
              {canSubmit && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!ready}
                  onClick={onSubmit}
                >
                  <CheckIcon />
                  Submit code
                </Button>
              )}
              <Button type="submit" size="sm" disabled={!ready || !question}>
                <ArrowUpIcon />
                Ask
              </Button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}
