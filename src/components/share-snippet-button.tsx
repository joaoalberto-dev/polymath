import { CheckIcon, Share2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type CopyStatus = "idle" | "copied" | "failed";

const STATUS_DISPLAY = {
  idle: { label: "Share", Icon: Share2Icon },
  copied: { label: "Link copied", Icon: CheckIcon },
  failed: { label: "Copy the link from the address bar", Icon: Share2Icon },
} satisfies Record<CopyStatus, { label: string; Icon: typeof CheckIcon }>;

export function ShareSnippetButton({ onShare }: { onShare: () => string }) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const { label, Icon } = STATUS_DISPLAY[status];

  useEffect(() => {
    if (status === "idle") return;
    const timeout = setTimeout(() => setStatus("idle"), 2000);
    return () => clearTimeout(timeout);
  }, [status]);

  const share = async () => {
    const url = onShare();
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <Button variant="ghost" size="sm" title={label} onClick={share}>
      <Icon />
      {status === "failed" ? "Share" : label}
    </Button>
  );
}
