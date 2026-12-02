import { useEffect, useState } from "react";
import type { Language } from "@/lib/languages";
import type { LearnerEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";
import type { LessonSnippet, SnippetAction } from "@/lib/snippets";
import { type ChatProblem, streamChat } from "@/lib/tutor/client";
import { buildChatMessages } from "@/lib/tutor/prompt";

/** A send first reads the last run, while the editor and preview are still on screen. */
export type TutorChat =
  | { status: "idle" }
  | { status: "preparing" }
  | { status: "streaming"; text: string; controller: AbortController }
  | { status: "failed"; problem: Exclude<ChatProblem, "aborted"> };

type TutorChatOptions = {
  snippet: LessonSnippet;
  language: Pick<Language, "label" | "fileExtension">;
  model: string | undefined;
  dispatch: (action: SnippetAction) => void;
  readReport: () => Promise<RunReport | undefined>;
};

/** Sends the learner's questions and submissions to the tutor and streams its replies. */
export function useTutorChat({ snippet, language, model, dispatch, readReport }: TutorChatOptions) {
  const [chat, setChat] = useState<TutorChat>({ status: "idle" });

  const streaming = chat.status === "streaming" ? chat : undefined;
  // Leaving the snippet unmounts its lesson, which stops a reply still streaming.
  useEffect(() => () => streaming?.controller.abort(), [streaming?.controller]);

  async function send(learn: (report: RunReport | null) => LearnerEntry) {
    if (chat.status === "preparing" || chat.status === "streaming" || model === undefined) return;
    const { id } = snippet;
    setChat({ status: "preparing" });
    const report = (await readReport()) ?? null;
    const entry = learn(report);
    dispatch({ type: "learn", id, entry, now: Date.now() });
    const controller = new AbortController();
    setChat({ status: "streaming", text: "", controller });
    const messages = buildChatMessages({
      language,
      code: snippet.code,
      lesson: [...snippet.lesson, entry],
      report,
    });

    let reply = "";
    const isThisChat = (current: TutorChat) =>
      current.status === "streaming" && current.controller === controller;
    const result = await streamChat(
      fetch,
      { model, messages },
      {
        signal: controller.signal,
        onText: (text) => {
          reply += text;
          setChat((current) => (isThisChat(current) ? { ...current, text: reply } : current));
        },
      },
    );
    dispatch({ type: "reply", id, text: reply, complete: result.ok, now: Date.now() });
    setChat((current) => {
      if (!isThisChat(current)) return current;
      return result.ok || result.problem === "aborted"
        ? { status: "idle" }
        : { status: "failed", problem: result.problem };
    });
  }

  return {
    chat,
    ask: (text: string) => send(() => ({ type: "question", text })),
    submit: () => send((report) => ({ type: "submission", code: snippet.code, report })),
    stop: () => streaming?.controller.abort(),
  };
}
