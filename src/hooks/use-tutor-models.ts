import { useEffect, useState } from "react";
import { useStoredState } from "@/hooks/use-stored-state";
import { readModels } from "@/lib/tutor/client";
import type { TutorModel } from "@/lib/tutor/protocol";

export type TutorModels =
  | { status: "loading" }
  | { status: "unavailable" }
  | {
      status: "ready";
      models: readonly TutorModel[];
      selected: TutorModel;
      select: (id: string) => void;
    };

const isString = (value: unknown): value is string => typeof value === "string";

/** The models the tutor offers, with the learner's choice remembered per browser. */
export function useTutorModels(): TutorModels {
  const [list, setList] = useState<Awaited<ReturnType<typeof readModels>> | "loading">("loading");
  const [chosen, setChosen] = useStoredState("polymath:tutor-model", "", isString);

  useEffect(() => {
    let current = true;
    void readModels(fetch).then((models) => {
      if (current) setList(models);
    });
    return () => {
      current = false;
    };
  }, []);

  if (list === "loading") return { status: "loading" };
  if (list === undefined) return { status: "unavailable" };
  const selected =
    list.models.find((model) => model.id === chosen) ??
    list.models.find((model) => model.id === list.default);
  if (!selected) return { status: "unavailable" };
  return { status: "ready", models: list.models, selected, select: setChosen };
}
