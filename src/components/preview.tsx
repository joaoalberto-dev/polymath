"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/languages";
import { isPreviewEvent, type PreviewMessage } from "@/lib/preview-protocol";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

type PreviewProps = {
  language: Language;
  code: string;
  consoleVisible: boolean;
  theme: Theme;
  onConsoleCountChange?: (count: number) => void;
  className?: string;
};

export function Preview({
  language,
  code,
  consoleVisible,
  theme,
  onConsoleCountChange,
  className,
}: PreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function handleMessage(event: MessageEvent<unknown>) {
      if (event.source !== iframeRef.current?.contentWindow || !isPreviewEvent(event.data)) return;
      if (event.data.type === "ready") setReady(true);
      if (event.data.type === "console-count") onConsoleCountChange?.(event.data.count);
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onConsoleCountChange]);

  useEffect(() => {
    if (!ready) return;
    const result = language.compile(code);
    send(
      iframeRef.current,
      result.ok ? { type: "run", code: result.code } : { type: "error", message: result.error },
    );
  }, [language, code, ready]);

  useEffect(() => {
    if (ready) send(iframeRef.current, { type: "console", visible: consoleVisible });
  }, [consoleVisible, ready]);

  useEffect(() => {
    if (ready) send(iframeRef.current, { type: "theme", theme });
  }, [theme, ready]);

  return (
    <iframe
      ref={iframeRef}
      title="Preview"
      sandbox="allow-scripts"
      srcDoc={language.previewDocument}
      className={cn("size-full border-0 bg-background", className)}
    />
  );
}

function send(iframe: HTMLIFrameElement | null, message: PreviewMessage) {
  // The sandboxed frame has an opaque origin, so "*" is the only target origin that works.
  iframe?.contentWindow?.postMessage(message, "*");
}
