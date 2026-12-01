"use client";

import {
  FileCodeIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlusIcon,
  TerminalIcon,
  Trash2Icon,
} from "lucide-react";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { DEFAULT_PANE_WIDTH, type PaneLayout, SnippetPanes } from "@/components/snippet-panes";
import { Button } from "@/components/ui/button";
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
import { useStoredState } from "@/hooks/use-stored-state";
import { createSnippet, loadSnippets, saveSnippets, type Snippet } from "@/lib/snippets";

const isLayout = (value: unknown): value is PaneLayout => value === "centered" || value === "full";
const isWidth = (value: unknown): value is number => typeof value === "number" && value > 0;
const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

export function Workspace() {
  use(browser("Snippets are stored in localStorage."));

  const [snippets, setSnippets] = useState<Snippet[]>(() => {
    const stored = loadSnippets(localStorage);
    return stored.length > 0 ? stored : [createSnippet("Counter")];
  });
  const [activeId, setActiveId] = useState(() => snippets[0]?.id);
  const active = snippets.find((snippet) => snippet.id === activeId) ?? snippets[0];

  useEffect(() => saveSnippets(localStorage, snippets), [snippets]);

  const [layout, setLayout] = useStoredState("polymath:layout", "centered", isLayout);
  const [width, setWidth] = useStoredState("polymath:pane-width", DEFAULT_PANE_WIDTH, isWidth);
  const [consoleVisible, setConsoleVisible] = useStoredState("polymath:console", false, isBoolean);
  const [consoleCount, setConsoleCount] = useState(0);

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
          <Button
            variant={consoleVisible ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={consoleVisible}
            onClick={() => setConsoleVisible(!consoleVisible)}
          >
            <TerminalIcon />
            Console
            {consoleCount > 0 && (
              <span className="rounded-full bg-foreground/10 px-1.5 text-xs tabular-nums">
                {consoleCount}
              </span>
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={layout === "full" ? "Centered layout" : "Full width layout"}
            title={layout === "full" ? "Centered layout" : "Full width layout"}
            onClick={() => setLayout(layout === "full" ? "centered" : "full")}
          >
            {layout === "full" ? <Minimize2Icon /> : <Maximize2Icon />}
          </Button>
        </header>
        {active && (
          <SnippetPanes
            key={active.id}
            code={active.code}
            onCodeChange={(code) => updateActive({ code })}
            layout={layout}
            width={width}
            onWidthChange={setWidth}
            consoleVisible={consoleVisible}
            onConsoleCountChange={setConsoleCount}
          />
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
