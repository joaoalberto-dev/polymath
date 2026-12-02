"use client";

import {
  FileCodeIcon,
  GraduationCapIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlusIcon,
  Share2Icon,
  TerminalIcon,
} from "lucide-react";
import Image from "next/image";
import { use, useEffect, useReducer, useState } from "react";
import { browser } from "react-dom";
import { DeleteSnippetAction } from "@/components/delete-snippet-action";
import { ShareSnippetButton } from "@/components/share-snippet-button";
import { SnippetLesson } from "@/components/snippet-lesson";
import { SnippetPanes } from "@/components/snippet-panes";
import { ThemeToggle } from "@/components/theme-toggle";
import { TutorSettings } from "@/components/tutor-settings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useStoredState } from "@/hooks/use-stored-state";
import { useTheme } from "@/hooks/use-theme";
import { useTutorModels } from "@/hooks/use-tutor-models";
import { LANGUAGES } from "@/lib/languages";
import { DEFAULT_PANE_WIDTH, isPaneLayout, isPaneWidth } from "@/lib/pane-layout";
import { decodeShare, encodeShare, withHash } from "@/lib/share";
import {
  activeSnippet,
  createCollection,
  createLesson,
  createSnippet,
  loadSnippets,
  openSharedSnippet,
  saveSnippets,
  type SnippetCollection,
  type SnippetMode,
  snippetReducer,
} from "@/lib/snippets";

const NEW_SNIPPET_GROUPS: readonly {
  mode: SnippetMode;
  label: string;
  title: string;
  itemSuffix: string;
}[] = [
  { mode: "lesson", label: "With tutor", title: "Lesson", itemSuffix: " with tutor" },
  { mode: "playground", label: "Without tutor", title: "Snippet", itemSuffix: "" },
];

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

/** Browsers throttle `history.replaceState`, so the URL follows edits only after a pause. */
const SHARE_URL_DELAY_MS = 300;

function linkedSnippet() {
  const shared = decodeShare(location.hash);
  return shared && openSharedSnippet(shared);
}

function openLinkedSnippet(collection: SnippetCollection): SnippetCollection {
  const linked = linkedSnippet();
  return linked ? snippetReducer(collection, { type: "open", snippet: linked }) : collection;
}

export function Workspace() {
  use(browser("Snippets are stored in localStorage."));

  const [collection, dispatch] = useReducer(snippetReducer, undefined, () =>
    openLinkedSnippet(createCollection(loadSnippets(localStorage), createSnippet("Counter"))),
  );
  const { snippets } = collection;
  const active = activeSnippet(collection);
  const language = LANGUAGES[active.language];

  useEffect(() => saveSnippets(localStorage, snippets), [snippets]);

  const shareHash = useDebouncedValue(active.shared ? encodeShare(active) : "", SHARE_URL_DELAY_MS);
  useEffect(() => {
    history.replaceState(history.state, "", withHash(location.href, shareHash));
  }, [shareHash]);

  useEffect(() => {
    const openLink = () => {
      const linked = linkedSnippet();
      if (linked) dispatch({ type: "open", snippet: linked });
    };
    addEventListener("hashchange", openLink);
    return () => removeEventListener("hashchange", openLink);
  }, []);

  const [layout, setLayout] = useStoredState("polymath:layout", "centered", isPaneLayout);
  const [width, setWidth] = useStoredState("polymath:pane-width", DEFAULT_PANE_WIDTH, isPaneWidth);
  const [consoleVisible, setConsoleVisible] = useStoredState("polymath:console", false, isBoolean);
  const [consoleCount, setConsoleCount] = useState(0);
  const { preference, setPreference, theme } = useTheme();
  const models = useTutorModels();

  const panes = {
    language,
    onCodeChange: (code: string) => dispatch({ type: "update", patch: { code }, now: Date.now() }),
    layout,
    width,
    onWidthChange: setWidth,
    consoleVisible: language.output === "console" || consoleVisible,
    theme,
    onConsoleCountChange: setConsoleCount,
  };

  return (
    <SidebarProvider className="h-svh min-h-0">
      <Sidebar>
        <SidebarHeader className="flex-row items-center gap-2.5 px-5 pt-5 pb-3 font-heading text-sm font-semibold tracking-tight">
          <Image
            src="/icon.png"
            alt=""
            width={20}
            height={20}
            unoptimized
            className="rounded-full"
          />
          Polymath
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup className="px-3">
            <SidebarGroupLabel>Snippets</SidebarGroupLabel>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarGroupAction title="New snippet" />}>
                <PlusIcon />
                <span className="sr-only">New snippet</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                {NEW_SNIPPET_GROUPS.map((group, index) => (
                  <DropdownMenuGroup key={group.mode}>
                    {index > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                    {Object.values(LANGUAGES).map((option) => (
                      <DropdownMenuItem
                        key={option.id}
                        aria-label={`${option.label}${group.itemSuffix}`}
                        onClick={() => {
                          const title = `${group.title} ${snippets.length + 1}`;
                          dispatch({
                            type: "create",
                            snippet:
                              group.mode === "lesson"
                                ? createLesson(title, option.id)
                                : createSnippet(title, option.id),
                          });
                        }}
                      >
                        {option.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <SidebarGroupContent>
              <SidebarMenu>
                {snippets.map((snippet) => (
                  <SidebarMenuItem key={snippet.id}>
                    <SidebarMenuButton
                      className="h-9 px-3"
                      isActive={snippet.id === active.id}
                      onClick={() => dispatch({ type: "select", id: snippet.id })}
                    >
                      {snippet.shared ? (
                        <Share2Icon />
                      ) : snippet.mode === "lesson" ? (
                        <GraduationCapIcon />
                      ) : (
                        <FileCodeIcon />
                      )}
                      <span className="flex min-w-0">
                        <span className="truncate">{snippet.title || "Untitled"}</span>
                        <span aria-hidden className="shrink-0 text-muted-foreground/60">
                          {LANGUAGES[snippet.language].fileExtension}
                        </span>
                      </span>
                    </SidebarMenuButton>
                    <DeleteSnippetAction
                      title={snippet.title}
                      onDelete={() =>
                        dispatch({
                          type: "delete",
                          id: snippet.id,
                          replacement: createSnippet("Counter"),
                        })
                      }
                    />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="gap-0 p-3">
          <TutorSettings />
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
            className="-mx-2 h-8 min-w-0 flex-1 rounded-md bg-transparent px-2 text-sm font-medium outline-none transition-colors placeholder:text-muted-foreground hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <ShareSnippetButton
            onShare={() => {
              dispatch({ type: "share" });
              return withHash(location.href, encodeShare(active));
            }}
          />
          {language.output === "view" && (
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
          )}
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
        {active.mode === "lesson" ? (
          <SnippetLesson
            key={active.id}
            snippet={active}
            models={models}
            dispatch={dispatch}
            {...panes}
          />
        ) : (
          <SnippetPanes key={active.id} code={active.code} {...panes} />
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
