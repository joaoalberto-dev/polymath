import { useEffect, useState } from "react";
import type { Language } from "@/lib/languages";
import { exerciseOf, type LearnerEntry } from "@/lib/lesson";
import type { RunReport } from "@/lib/preview-protocol";
import type { Snippet, SnippetAction } from "@/lib/snippets";
import { type ChatProblem, streamChat } from "@/lib/tutor/client";
import { buildChatMessages } from "@/lib/tutor/prompt";

export type TutorChat =
  | { status: "idle" }
  | { status: "streaming"; snippetId: string; text: string; controller: AbortController }
  | { status: "failed"; snippetId: string; problem: Exclude<ChatProblem, "aborted"> };

type TutorChatOptions = {
  snippet: Snippet;
  language: Pick<Language, "label" | "fileExtension">;
  model: string | undefined;
  dispatch: (action: SnippetAction) => void;
  readReport: () => Promise<RunReport | undefined>;
  /** Called once a reply has handed the learner a new exercise. */
  onExercise: () => void;
};

/** Sends the learner's questions and submissions to the tutor and streams its replies. */
export function useTutorChat({
  snippet,
  language,
  model,
  dispatch,
  readReport,
  onExercise,
}: TutorChatOptions) {
  const [chat, setChat] = useState<TutorChat>({ status: "idle" });

  const streaming = chat.status === "streaming" ? chat : undefined;
  // Leaving the snippet unmounts its lesson, which stops a reply still streaming.
  useEffect(() => () => streaming?.controller.abort(), [streaming?.controller]);

  async function send(learn: (report: RunReport | null) => LearnerEntry) {
    if (chat.status === "streaming" || model === undefined) return;
    const controller = new AbortController();
    const { id } = snippet;
    setChat({ status: "streaming", snippetId: id, text: "", controller });

    const report = (await readReport()) ?? null;
    const entry = learn(report);
    dispatch({ type: "learn", id, entry, now: Date.now() });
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
    if (result.ok && exerciseOf({ type: "reply", text: reply }) !== undefined) onExercise();
    setChat((current) => {
      if (!isThisChat(current)) return current;
      return result.ok || result.problem === "aborted"
        ? { status: "idle" }
        : { status: "failed", snippetId: id, problem: result.problem };
    });
  }

  return {
    chat,
    ask: (text: string) => send(() => ({ type: "question", text })),
    submit: () => send((report) => ({ type: "submission", code: snippet.code, report })),
    stop: () => streaming?.controller.abort(),
  };
}
