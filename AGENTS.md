<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project rules

These rules apply to every change, by agents and humans. A rule that can be checked by a tool is
checked by `npm run check`, and a change is done only when that command passes.

## Code

- **Everything is typed.** TypeScript only, `strict` plus `noUncheckedIndexedAccess`. No `any`, no
  `@ts-ignore` / `@ts-expect-error`. Validate untyped data (storage, `postMessage`, JSON) with a type
  guard at the boundary.
- **No implicit state machines.** When a value moves through states, model it as one discriminated
  union with explicit transitions, not as several booleans, nullable refs or flags that must agree.
- **No unnecessary comments.** The code is the source of truth. Name things so they need no
  explanation. A comment is only for a _why_ the code cannot express (a browser quirk, a constraint
  of a dependency).
- **No temporary patches.** Fix the cause, not the symptom. `TODO`, `FIXME`, `HACK` and similar
  markers are lint errors.
- **One standard implementation per problem.** Before writing something, look for the existing way
  the project solves it (storage, debouncing, styling, testing) and reuse it. Do not add a second
  library or pattern for a solved problem; change the standard one instead.

## Architecture

- **Modules are decoupled.** Dependencies point one way:

  | Layer                | May import                                        |
  | -------------------- | ------------------------------------------------- |
  | `src/lib/`           | only `src/lib/` (no React, no Next.js)            |
  | `src/hooks/`         | `src/lib/`                                        |
  | `src/worker/`        | `src/lib/`                                        |
  | `src/components/ui/` | `src/components/ui/`, `src/hooks/`, `@/lib/utils` |
  | `src/components/`    | `src/components/`, `src/hooks/`, `src/lib/`       |
  | `src/app/`           | anything                                          |

  Import cycles and `../` imports are not allowed; use the `@/` alias.

- **Languages are strategies.** Each language lives in its own `src/lib/languages/<id>/` module and
  implements the `Language` interface (`src/lib/languages/language.ts`): how to highlight, compile
  and run its snippets. A language may import the interface and shared `src/lib/` code, never
  another language. Only the registry (`src/lib/languages/index.ts`) knows every language; the UI
  depends on `Language`, never on a specific one.

- **The only server is a stateless Worker.** The app is a static export. `src/worker/` is the
  Cloudflare Worker entry for `/api/*`; it holds no data and keeps its logic in `src/lib/` so it is
  unit tested like the rest. Secrets stay in `HttpOnly` cookies that only the Worker reads.
  In development the tutor only uses OpenRouter models with a free quota (IDs ending in `:free`):
  `npm run dev:api` sets `MODEL_TIER=free` and the Worker rejects any other model.

- **Executable architecture.** Architectural rules live in tooling (`.oxlintrc.json`, `tsconfig.json`,
  `vitest.config.mts`), not only in this document. When you add a rule here, enforce it there.
- **Always fight architectural entropy.** Leave every module you touch simpler than you found it.
  Remove dead code, duplicated logic and stale abstractions as part of the change that exposes them.

## Tests

- **Everything is tested.** Logic in `src/lib/` has unit tests (`*.test.ts`); UI behavior has
  browser tests (`*.browser.test.tsx`). Coverage thresholds in `vitest.config.mts` must not drop.
  Only framework wiring in `src/app/` and generated `src/components/ui/` are excluded.
- **Every fixed bug becomes a property test.** Use `fast-check` to state the invariant the bug broke,
  and check that the test fails without the fix. Name it `property: <invariant>`.

## Commits

- **Atomic:** one logical change per commit, and every commit passes `npm run check`.
- **Small:** split refactors, features and fixes into separate commits.
- Use [Conventional Commits](https://www.conventionalcommits.org) (`feat:`, `fix:`, `refactor:`,
  `test:`, `docs:`, `chore:`).
