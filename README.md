# Polymath

A playground for practicing JavaScript and React. Write a snippet and see the result as you type.

## Features

- **Snippets**: a sidebar lists every snippet. Create, rename and delete them. They are saved in the browser's `localStorage`.
- **Live preview**: the result re-renders 150ms after you stop typing.
  - If the snippet has a default export that is a component, it is rendered.
  - Plain JavaScript runs too. Use `console.log` to see output.
  - Syntax and runtime errors are shown in the preview.
- **Any npm package**: `react` and `react-dom` are built in. Other bare imports, such as `import confetti from "canvas-confetti"`, load from [esm.sh](https://esm.sh).
- **Minimal editor**: syntax highlighting, Tab / Shift+Tab to indent and outdent, Enter keeps indentation, and native undo.
- **Tutor**: create a snippet **with tutor** to get a lesson instead of a playground. It reads like a conversation: you ask, the tutor explains and proposes a challenge, the preview and editor appear below it, and the tutor reviews the code you submit (with its errors and console output), possibly with the next challenge. The lesson is saved with the snippet and never included in share links. It uses your own [OpenRouter](https://openrouter.ai) key and a model you pick.
- **Console**: hidden by default. The header button shows the number of logged lines and toggles the console panel.
- **Two layouts**:
  - **Centered** (default): preview and editor are rounded cards, 600px wide. Drag the grips on either side to change the width, or drag the gap between them to change their heights. Grips appear when the pointer is near them.
  - **Full width**: preview and editor fill the content area.

  The layout, width and console state are remembered.

## Example

```tsx
import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);

  console.log("render", count);

  return <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>;
}
```

## How it works

1. [Sucrase](https://github.com/alangpierce/sucrase) compiles the snippet's TSX/JSX to an ES module in the app. Bare imports other than React are rewritten to esm.sh URLs.
2. The module is sent with `postMessage` to an iframe with `sandbox="allow-scripts"`. The iframe has an opaque origin, so snippet code cannot reach the app's DOM, storage or cookies.
3. Inside the iframe, an import map points `react` and `react-dom` to esm.sh. The module is loaded from a blob URL, its default export is rendered, and `console` calls are shown in the console panel.
4. Timers started by a snippet are cleared before each run, so old code stops producing output.

The editor is a transparent `textarea` layered over code highlighted by [`@tanstack/highlight`](https://tanstack.com/highlight).

### Limitations

- The preview needs internet access to load React and packages from esm.sh.
- An infinite loop in a snippet freezes the tab.

## Stack

Next.js 16, React 19, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) on Base UI, oxlint, oxfmt and Vitest (with browser mode on Playwright).

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The AI tutor's API is a Cloudflare Worker (`src/worker/`). To use it in development, also run
`npm run dev:api` in a second terminal: `next dev` forwards `/api/*` to it on port 8787. Then open
**Tutor** in the sidebar and paste an [OpenRouter API key](https://openrouter.ai/keys). In
development the tutor only accepts [free models](https://openrouter.ai/models?max_price=0)
(IDs ending in `:free`).

| Script                  | Description                                  |
| ----------------------- | -------------------------------------------- |
| `npm run dev`           | Start the dev server                         |
| `npm run dev:api`       | Serve the tutor API (free models only)       |
| `npm run build`         | Production build                             |
| `npm run lint`          | Lint with oxlint                             |
| `npm run format`        | Format with oxfmt                            |
| `npm test`              | Run unit and browser tests in watch mode     |
| `npm run test:run`      | Run all tests once                           |
| `npm run test:unit`     | Unit tests only                              |
| `npm run test:browser`  | Browser tests only (Chromium via Playwright) |
| `npm run test:coverage` | All tests with coverage thresholds           |
| `npm run check`         | Everything a commit must pass                |

Browser tests load React from esm.sh, so they need internet access. Install the Chromium browser once with `npx playwright install chromium`.

## Contributing

Read the [project rules](AGENTS.md#project-rules) before changing anything. They apply to humans and
agents alike, and `npm run check` (typecheck, lint, format and tests with coverage) must pass on
every commit.

## Project structure

```
src/
  app/                      Next.js app (layout, page, global styles)
  components/
    workspace.tsx           Sidebar, header and snippet state
    snippet-panes.tsx       Playground layout
    snippet-lesson.tsx      Lesson layout: conversation, exercise cell, composer
    code-cell.tsx           Preview above editor, with height resizing
    resizable-column.tsx    Centered column with width grips
    lesson-thread.tsx       The conversation with the tutor
    lesson-composer.tsx     Ask, pick a model, stop a reply
    code-editor.tsx         Minimal code editor
    preview.tsx             Sandboxed iframe that runs snippets
    tutor-settings.tsx      Tutor menu: save or remove the OpenRouter key
    ui/                     shadcn/ui components
  hooks/                    Debounce, localStorage state, tutor models and chat
  lib/
    transpile.ts            Snippet → ES module (Sucrase + import rewriting)
    preview-document.ts     HTML and runtime of the preview iframe
    snippets.ts             Snippet model and storage
    lesson.ts               A lesson's entries and how exercises replace the code
    tutor/                  Tutor API, streaming client, Markdown, prompt and models
  worker/                   Cloudflare Worker entry for /api/*
```
