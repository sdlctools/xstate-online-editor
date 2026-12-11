# Settle's app — spike v3

One page: **Runtime v2**, at `/`. An XState machine written (Monaco, TypeScript across the project's files), drawn (a statechart laid out by ELK, the
Linear view, the Map), and run, seen from any of its actors; it opens on the reworked issue-flow draft (namespaced
events, one station at the root, gates as parallel prerequisites), its controls grouped by namespace, and its
Examples tree holds the drafts, the starters and Settle's own machines (generated from `../machines` by
`yarn machines`). React 19 + TypeScript 7 (Vite 8), MUI 9, react-router 8, i18next, XState 5, Vitest 5.

What it keeps of the react-mui-app-boilerplate-2026 boilerplate it started from: the shell (header, a sidebar with
one entry, the optional footer, page titles, one `h1`, a skip link, focus on navigation), the themes (default, high
contrast, console; light and dark; Settings → Appearance; `yarn theme:bootstrap`), English and Hebrew (right to left,
the language in the URL), and the design-system components and patterns the shell and Runtime v2 use.

**The old spikes are the reference:** spike v2, `spike/settle-app` (worktree `~/projects/jsw-worktrees/spike-settle-app`,
port 8891), has the Machines page, the per-machine simulators, the Playground, Playground (tabs), Runtime v1, the
theme editor, the design gallery, the blog and the rest of the boilerplate; the repo's `sim/` (port 8890) is the
first simulator.

```bash
yarn              # install (Yarn classic 1.x, yarn.lock; don't mix in npm)
yarn dev          # http://127.0.0.1:8892 (strictPort); `yarn machines` runs first
yarn build        # the machines, type-check (tsc -b), production build into dist/
yarn lint         # oxlint
yarn test:run     # every test once; `yarn test` watches, test:unit / test:ui one group
yarn theme:bootstrap ocean   # a new theme: its file, its registry entry, its name in both catalogs
```

`/machines/runtime-v2`, the page's address in v2, redirects to `/` with its query.

## What is where

| Path | What |
|---|---|
| `src/routes.tsx` | The routes: `/` (Runtime v2, lazy), the redirect, Settings, not-found. |
| `src/views/machines/runtime-v2/` | The page; it builds on `runtime-v1/` (actors, session, v1's draft), `playground-tabs/` (sidebar, controls, examples tree, Graph / Status / Context / Snapshot tabs, zoom), `playground/` (compile, chart model and layout, statechart, code editor), `linear/`, `map/`, and `engine.ts` (the repo's `engine/evaluator.mjs`). |
| `scripts/build-machines.mjs` | `yarn machines`: `../machines/*/machine.json` → `src/views/machines/generated/` (git-ignored). |
| `src/views/main/` | The shell: layout, sidebar (`navFolders.ts`, `navItems.ts`: one entry), page title and head, focus. |
| `src/theme/`, `src/design-system/` | The theme provider and switches; the themes, the theme builder, the kept components and patterns (`docs/design/`). |
| `src/locales/en.ts`, `he.ts` | The catalogs; `he` is typed as `typeof en`. |
| `src/test/` | Vitest setup and helpers. |

## Conventions

- Logical CSS properties only, so a screen mirrors under Hebrew; no literal UI text (both catalogs); colours from the
  theme; UI from the design system first (a section's `index.ts`). `CLAUDE.md` and `.claude/rules/` have the rest.
