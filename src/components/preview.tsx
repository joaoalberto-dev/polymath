"use client";

import { useEffect, useRef, useState } from "react";
import { buildPreviewDocument, type PreviewMessage } from "@/lib/preview-document";
import { transpile } from "@/lib/transpile";
import { cn } from "@/lib/utils";

const PREVIEW_DOCUMENT = buildPreviewDocument();

/**
 * Runs a snippet inside a sandboxed iframe. The sandbox has an opaque origin, so snippet code
 * cannot reach the app's DOM, storage or cookies.
 */
export function Preview({ code, className }: { code: string; className?: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.source === iframeRef.current?.contentWindow && event.data?.type === "ready") {
        setReady(true);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const result = transpile(code);
    const message: PreviewMessage = result.ok
      ? { type: "run", code: result.code }
      : { type: "error", message: result.error };
    // The sandboxed frame has an opaque origin, so "*" is the only target origin that works.
    iframeRef.current?.contentWindow?.postMessage(message, "*");
  }, [code, ready]);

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
