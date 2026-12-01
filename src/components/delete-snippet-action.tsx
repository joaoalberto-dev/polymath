import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { SidebarMenuAction } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

type DeleteStep = "idle" | "confirming";

export function DeleteSnippetAction({ title, onDelete }: { title: string; onDelete: () => void }) {
  const [step, setStep] = useState<DeleteStep>("idle");
  const cancel = () => setStep("idle");

  return (
    <SidebarMenuAction
      showOnHover={step === "idle"}
      title={step === "idle" ? "Delete snippet" : undefined}
      className={cn(
        "h-5 -translate-y-1/2 peer-data-[size=default]/menu-button:top-1/2",
        step === "confirming" &&
          "aspect-auto w-auto px-1.5 text-xs font-medium text-destructive hover:text-destructive",
      )}
      onClick={step === "idle" ? () => setStep("confirming") : onDelete}
      onBlur={cancel}
      onPointerLeave={cancel}
      onKeyDown={(event) => event.key === "Escape" && cancel()}
    >
      {step === "idle" ? (
        <>
          <Trash2Icon />
          <span className="sr-only">Delete {title}</span>
        </>
      ) : (
        "Confirm"
      )}
    </SidebarMenuAction>
  );
}
