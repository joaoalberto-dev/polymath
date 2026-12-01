"use client";

import {
  FileCodeIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlusIcon,
  TerminalIcon,
  Trash2Icon,
} from "lucide-react";
import { use, useEffect, useReducer, useState } from "react";
import { browser } from "react-dom";
import { SnippetPanes } from "@/components/snippet-panes";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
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
import { useTheme } from "@/hooks/use-theme";
import { DEFAULT_PANE_WIDTH, isPaneLayout, isPaneWidth } from "@/lib/pane-layout";
import {
  activeSnippet,
  createCollection,
  createSnippet,
  loadSnippets,
  saveSnippets,
  snippetReducer,
} from "@/lib/snippets";

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

export function Workspace() {
  use(browser("Snippets are stored in localStorage."));

  const [collection, dispatch] = useReducer(snippetReducer, undefined, () =>
    createCollection(loadSnippets(localStorage), createSnippet("Counter")),
  );
  const { snippets } = collection;
  const active = activeSnippet(collection);

  useEffect(() => saveSnippets(localStorage, snippets), [snippets]);

  const [layout, setLayout] = useStoredState("polymath:layout", "centered", isPaneLayout);
  const [width, setWidth] = useStoredState("polymath:pane-width", DEFAULT_PANE_WIDTH, isPaneWidth);
  const [consoleVisible, setConsoleVisible] = useStoredState("polymath:console", false, isBoolean);
  const [consoleCount, setConsoleCount] = useState(0);
  const { preference, setPreference, theme } = useTheme();

  return (
    <SidebarProvider className="h-svh min-h-0">
      <Sidebar>
        <SidebarHeader className="px-5 pt-5 pb-3 font-heading text-sm font-semibold tracking-tight">
          Polymath
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-3">
            <SidebarGroupLabel>Snippets</SidebarGroupLabel>
            <SidebarGroupAction
              title="New snippet"
              onClick={() =>
                dispatch({
                  type: "create",
                  snippet: createSnippet(`Snippet ${snippets.length + 1}`),
                })
              }
            >
              <PlusIcon />
              <span className="sr-only">New snippet</span>
            </SidebarGroupAction>
            <SidebarGroupContent>
              <SidebarMenu>
                {snippets.map((snippet) => (
                  <SidebarMenuItem key={snippet.id}>
                    <SidebarMenuButton
                      className="h-9 px-3"
                      isActive={snippet.id === active.id}
                      onClick={() => dispatch({ type: "select", id: snippet.id })}
                    >
                      <FileCodeIcon />
                      <span>{snippet.title || "Untitled"}</span>
                    </SidebarMenuButton>
                    <SidebarMenuAction
                      showOnHover
                      title="Delete snippet"
                      onClick={() =>
                        dispatch({
                          type: "delete",
                          id: snippet.id,
                          replacement: createSnippet("Counter"),
                        })
                      }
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
        <SidebarFooter className="p-3">
          <ThemeToggle preference={preference} onPreferenceChange={setPreference} />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          <input
            aria-label="Snippet title"
            value={active.title}
            onChange={(event) =>
              dispatch({ type: "update", patch: { title: event.target.value }, now: Date.now() })
            }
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
        <SnippetPanes
          key={active.id}
          code={active.code}
          onCodeChange={(code) => dispatch({ type: "update", patch: { code }, now: Date.now() })}
          layout={layout}
          width={width}
          onWidthChange={setWidth}
          consoleVisible={consoleVisible}
          theme={theme}
          onConsoleCountChange={setConsoleCount}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}
