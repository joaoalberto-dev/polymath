"use client";

import { useEffect, useRef, useState } from "react";
import { buildPreviewDocument } from "@/lib/preview-document";
import { isPreviewEvent, type PreviewMessage } from "@/lib/preview-protocol";
import { transpile } from "@/lib/transpile";
import { cn } from "@/lib/utils";

const PREVIEW_DOCUMENT = buildPreviewDocument();

type PreviewProps = {
  code: string;
  consoleVisible: boolean;
  onConsoleCountChange?: (count: number) => void;
  className?: string;
};

/**
 * Runs a snippet inside a sandboxed iframe. The sandbox has an opaque origin, so snippet code
 * cannot reach the app's DOM, storage or cookies.
 */
export function Preview({ code, consoleVisible, onConsoleCountChange, className }: PreviewProps) {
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
    const result = transpile(code);
    send(
      iframeRef.current,
      result.ok ? { type: "run", code: result.code } : { type: "error", message: result.error },
    );
  }, [code, ready]);

  useEffect(() => {
    if (ready) send(iframeRef.current, { type: "console", visible: consoleVisible });
  }, [consoleVisible, ready]);

  return (
    <iframe
      ref={iframeRef}
      title="Preview"
      sandbox="allow-scripts"
      srcDoc={PREVIEW_DOCUMENT}
      className={cn("size-full border-0 bg-white", className)}
    />
  );
}

function send(iframe: HTMLIFrameElement | null, message: PreviewMessage) {
  // The sandboxed frame has an opaque origin, so "*" is the only target origin that works.
  iframe?.contentWindow?.postMessage(message, "*");
}
