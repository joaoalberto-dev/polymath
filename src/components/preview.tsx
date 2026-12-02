"use client";

import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Language } from "@/lib/languages";
import { isPreviewEvent, type PreviewMessage, type RunReport } from "@/lib/preview-protocol";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** A run that has not settled by then is reported as it stands. */
const REPORT_TIMEOUT_MS = 1000;

export type PreviewHandle = {
  /** Resolves to `undefined` when the preview cannot answer. */
  requestReport: () => Promise<RunReport | undefined>;
};

type PreviewProps = {
  ref?: Ref<PreviewHandle>;
  language: Language;
  code: string;
  consoleVisible: boolean;
  theme: Theme;
  onConsoleCountChange?: (count: number) => void;
  className?: string;
};

export function Preview({
  ref,
  language,
  code,
  consoleVisible,
  theme,
  onConsoleCountChange,
  className,
}: PreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const reportWaiters = useRef(new Set<(report: RunReport | undefined) => void>());

  useImperativeHandle(
    ref,
    () => ({
      requestReport: () =>
        new Promise((resolve) => {
          if (!ready) return resolve(undefined);
          const finish = (report: RunReport | undefined) => {
            clearTimeout(timeout);
            reportWaiters.current.delete(finish);
            resolve(report);
          };
          const timeout = setTimeout(finish, REPORT_TIMEOUT_MS, undefined);
          reportWaiters.current.add(finish);
          send(iframeRef.current, { type: "report" });
        }),
    }),
    [ready],
  );

  useEffect(() => {
    function handleMessage(event: MessageEvent<unknown>) {
      if (event.source !== iframeRef.current?.contentWindow || !isPreviewEvent(event.data)) return;
      if (event.data.type === "ready") setReady(true);
      if (event.data.type === "console-count") onConsoleCountChange?.(event.data.count);
      if (event.data.type === "report") {
        for (const finish of reportWaiters.current) finish(event.data.report);
      }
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
