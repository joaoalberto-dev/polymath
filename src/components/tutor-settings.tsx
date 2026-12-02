"use client";

import { GraduationCapIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { readTokenStatus, removeToken, saveToken, type TokenProblem } from "@/lib/tutor/client";

type KeyState =
  | { status: "checking" }
  | { status: "unreachable" }
  | { status: "missing"; problem?: TokenProblem }
  | { status: "saving" }
  | { status: "saved" }
  | { status: "removing" };

const PROBLEM_MESSAGE = {
  "invalid-token": "OpenRouter did not accept this key.",
  unavailable: "Could not reach OpenRouter. Try again.",
} satisfies Record<TokenProblem, string>;

export function TutorSettings() {
  const [state, setState] = useState<KeyState>({ status: "checking" });
  const [draft, setDraft] = useState("");

  const check = async () => {
    setState({ status: "checking" });
    const configured = await readTokenStatus(fetch);
    if (configured === undefined) setState({ status: "unreachable" });
    else setState(configured ? { status: "saved" } : { status: "missing" });
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState({ status: "saving" });
    const result = await saveToken(fetch, draft);
    setDraft("");
    setState(result.ok ? { status: "saved" } : { status: "missing", problem: result.problem });
  };

  const remove = async () => {
    setState({ status: "removing" });
    setState((await removeToken(fetch)) ? { status: "missing" } : { status: "saved" });
  };

  return (
    <Sheet onOpenChange={(open) => open && void check()}>
      <SidebarMenu>
        <SidebarMenuItem>
          <SheetTrigger render={<SidebarMenuButton className="h-9 px-3" />}>
            <GraduationCapIcon />
            <span>Tutor</span>
          </SheetTrigger>
        </SidebarMenuItem>
      </SidebarMenu>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Tutor</SheetTitle>
          <SheetDescription>
            The tutor runs on{" "}
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-3 hover:text-foreground"
            >
              OpenRouter
            </a>{" "}
            with your own API key. Polymath keeps it in a secure cookie that only its tutor API
            receives: no page script or snippet can read it.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 px-4">
          {state.status === "checking" && <p className="text-muted-foreground">Checking…</p>}
          {state.status === "unreachable" && (
            <p role="alert" className="text-destructive">
              The tutor API is unavailable.
            </p>
          )}
          {(state.status === "saved" || state.status === "removing") && (
            <>
              <p>An OpenRouter key is saved in this browser.</p>
              <Button
                variant="outline"
                className="self-start"
                disabled={state.status === "removing"}
                onClick={remove}
              >
                Remove key
              </Button>
            </>
          )}
          {(state.status === "missing" || state.status === "saving") && (
            <form onSubmit={save} className="flex flex-col gap-3">
              <label htmlFor="openrouter-key" className="font-medium">
                OpenRouter API key
              </label>
              <Input
                id="openrouter-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder="sk-or-v1-…"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-invalid={state.status === "missing" && state.problem !== undefined}
                aria-describedby="openrouter-key-problem"
              />
              <p id="openrouter-key-problem" role="alert" className="text-destructive empty:hidden">
                {state.status === "missing" && state.problem && PROBLEM_MESSAGE[state.problem]}
              </p>
              <Button
                type="submit"
                className="self-start"
                disabled={state.status === "saving" || draft.trim() === ""}
              >
                {state.status === "saving" ? "Saving…" : "Save key"}
              </Button>
            </form>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
