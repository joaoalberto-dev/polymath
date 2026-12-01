"use client";

import { FileCodeIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { CodeEditor } from "@/components/code-editor";
import { Preview } from "@/components/preview";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { createSnippet, loadSnippets, saveSnippets, type Snippet } from "@/lib/snippets";

const PREVIEW_DEBOUNCE_MS = 150;

export function Workspace() {
  use(browser("Snippets are stored in localStorage."));

  const [snippets, setSnippets] = useState<Snippet[]>(() => {
    const stored = loadSnippets(localStorage);
    return stored.length > 0 ? stored : [createSnippet("Counter")];
  });
  const [activeId, setActiveId] = useState(() => snippets[0]?.id);
  const active = snippets.find((snippet) => snippet.id === activeId) ?? snippets[0];

  useEffect(() => saveSnippets(localStorage, snippets), [snippets]);

  function updateActive(patch: Partial<Pick<Snippet, "title" | "code">>) {
    setSnippets((current) =>
      current.map((snippet) =>
        snippet.id === active?.id ? { ...snippet, ...patch, updatedAt: Date.now() } : snippet,
      ),
    );
  }

  function addSnippet() {
    const snippet = createSnippet(`Snippet ${snippets.length + 1}`);
    setSnippets((current) => [snippet, ...current]);
    setActiveId(snippet.id);
  }

  function deleteSnippet(id: string) {
    const remaining = snippets.filter((snippet) => snippet.id !== id);
    const next = remaining.length > 0 ? remaining : [createSnippet("Counter")];
    setSnippets(next);
    if (id === active?.id) setActiveId(next[0]?.id);
  }

  return (
    <SidebarProvider className="h-svh min-h-0">
      <Sidebar>
        <SidebarHeader className="px-4 py-3 font-heading text-sm font-semibold tracking-tight">
          Polymath
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Snippets</SidebarGroupLabel>
            <SidebarGroupAction title="New snippet" onClick={addSnippet}>
              <PlusIcon />
              <span className="sr-only">New snippet</span>
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                {snippets.map((snippet) => (
                  <SidebarMenuItem key={snippet.id}>
                    <SidebarMenuButton
                      isActive={snippet.id === active?.id}
                      onClick={() => setActiveId(snippet.id)}
                    >
                      <FileCodeIcon />
                      <span>{snippet.title || "Untitled"}</span>
                    </SidebarMenuButton>
                    <SidebarMenuAction
                      showOnHover
                      title="Delete snippet"
                      onClick={() => deleteSnippet(snippet.id)}
                    >
                      <Trash2Icon />
                      <span className="sr-only">Delete {snippet.title}</span>
                    </SidebarMenuAction>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>

      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger />
          <input
            aria-label="Snippet title"
            value={active?.title ?? ""}
            onChange={(event) => updateActive({ title: event.target.value })}
            placeholder="Untitled"
            className="min-w-0 flex-1 bg-transparent text-sm font-medium outline-none"
          />
        </header>
        {active && (
          <SnippetPanes
            key={active.id}
            code={active.code}
            onCodeChange={(code) => updateActive({ code })}
          />
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}

function SnippetPanes({
  code,
  onCodeChange,
}: {
  code: string;
  onCodeChange: (code: string) => void;
}) {
  const previewCode = useDebouncedValue(code, PREVIEW_DEBOUNCE_MS);

  return (
    <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
      <ResizablePanel defaultSize="50%" minSize="10%">
        <Preview code={previewCode} />
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize="50%" minSize="10%">
        <CodeEditor value={code} onValueChange={onCodeChange} className="size-full" />
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
