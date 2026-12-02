# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers practicing JavaScript and React, at any level. They come to drill a concept, try a
pattern or poke at a package, see the result immediately, and repeat. Sessions are short and
frequent; the snippet is the unit of work, not a project.

## Product Purpose

Polymath is a playground where you write a snippet and see it run as you type. A component exported
by default renders in the preview; plain JavaScript runs with its `console` output shown. Success is
a learner going from an idea to a running result with nothing in between: no account, no project,
no setup.

## Positioning

Where CodeSandbox, StackBlitz and JSFiddle are built for building and hosting projects, Polymath is
built for practice:

- **Instant, zero setup.** Open and type. No accounts, projects or file trees; the preview updates
  150ms after typing stops.
- **Local-first and private.** Snippets live in the browser's `localStorage`. Nothing is stored on a
  server. Sharing travels inside the URL hash.
- **Minimal and calm.** One editor, one preview and an optional console. Fewer features on purpose.
- **Practice-focused.** Made for repetition and learning, not for shipping.

## Operating Context

- Used in a desktop browser alongside learning material (docs, courses, articles).
- A sidebar lists snippets: create (choosing with or without tutor, and the language), rename, delete (with confirmation),
  share by link.
- Two layouts: centered cards (default, resizable width and split) and full width. Layout, width,
  console visibility and theme (light/dark) are remembered per browser.

## Capabilities and Constraints

- Each snippet has a language, added one at a time as modules behind a common interface:
  - **React**: TSX/JSX compiled in the app by Sucrase; a default-exported component renders.
    `react` and `react-dom` are built in.
  - **TypeScript**: plain TypeScript compiled by Sucrase; the preview shows its console output.
  - In both, any other bare import loads from esm.sh.
  - **Python**: CPython in WebAssembly (Pyodide, from jsDelivr); `print` goes to the console and
    tracebacks start at the snippet. Packages Pyodide ships (numpy, pandas…) load on import.
  - **C**: compiled by Clang and LLD in WebAssembly (YoWASP, from jsDelivr) to a WASI program; its
    stdout and stderr go to the console, and Clang's warnings and errors appear in the preview.
- Code runs in an iframe with `sandbox="allow-scripts"` and an opaque origin, so snippets cannot
  reach the app's DOM, storage or cookies. Timers from a previous run are cleared before each run.
- Syntax and runtime errors appear in the preview.
- The editor is a transparent `textarea` over highlighted code: Tab/Shift+Tab indent, Enter keeps
  indentation, native undo.
- Known limits: the preview needs internet access (esm.sh, jsDelivr); an infinite loop freezes the
  tab; Python has no `input()` and C has no stdin; the C compiler is a large first download.
- Deployed as a static export to Cloudflare Workers. The only server code is a stateless Worker
  under `/api` that proxies the AI tutor to OpenRouter; it stores nothing.
- The tutor uses the learner's own OpenRouter API key, entered in the sidebar's Tutor menu. It is
  checked with OpenRouter and kept in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie scoped to
  `/api/tutor`, so neither page scripts nor snippets can read it.
- A new snippet is either a playground (without tutor) or a lesson (with tutor). A lesson is a
  conversation, oldest first: a question, an explanation with a challenge, the preview and editor
  to solve it, the tutor's review of the submitted code, and so on. The preview and editor appear
  only once there is a challenge, as the newest block; before that the lesson invites a question.
  The tutor sees the lesson's language, code and the last run's error and console. The lesson is
  stored in `localStorage`, never in share links, and code an exercise replaces is kept in it. A short list of models is
  offered (free ones in development) and the choice is remembered per browser.
- Engineering rules in `AGENTS.md` are binding (typed, tested, `npm run check` must pass).

## Brand Commitments

- Name: **Polymath**.
- The stained-glass portrait of Leonardo da Vinci (`src/app/icon.png`, `src/app/apple-icon.png`,
  `src/app/favicon.ico`) is the app icon and part of the identity, along with the Renaissance-polymath
  idea behind the name.

## Evidence on Hand

- The README's example snippet and feature list.
- No users, testimonials, usage numbers or press exist. Do not invent them.

## Product Principles

1. **Nothing between idea and result.** Every added step before the first run is a cost.
2. **The learner's code is the content.** The interface frames the editor and preview and stays out
   of their way.
3. **Private by default.** Data stays in the browser unless the learner chooses to share it.
4. **Fewer, finished features.** Prefer one complete capability over several partial ones.
