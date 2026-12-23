# xstate-online-editor

**xstate-online-editor** is the spike of authoring and simulating XState machines in a browser (Settle's spike v3). Its
sibling, **agentic-state** (a separate, coming project: Django, React, and the machines executed server-side by XState
in a Node service), runs such machines; this editor is its design tool. The npm name `agentic-state` is that project's;
this one is `private`. The display name is `xstate-online-editor` everywhere (header, titles, both languages). One page,
at `/` (`views/machines/runtime-v2/`, still named Runtime v2; `/machines/runtime-v2` redirects there): a **project** —
a folder of TypeScript files whose entry, `main.ts`, exports the machine — written in Monaco (a model per file, XState's
types; `projects/ProjectEditor.tsx`), loaded by the project loader (sucrase, relative imports resolved as on disk, bare
imports only `xstate`; `projects/loader.ts`), drawn (Graph by ELK, Map, Linear, Flow: [`docs/flow-view.md`](docs/flow-view.md), `meta.flow`) and run, seen from any of its actors,
started with the input chosen in the Start with… tab when it declares one (`start/`, `meta.input`: [`docs/start-with.md`](docs/start-with.md)).
The header's trail links to a **folder's page** (`runtime-v2/FolderView.tsx`): its folders and projects as cards, each
project's map drawn small, New folder made there. A project's own folders are real ones (empty ones kept, in every
place): New folder / Rename folder / Delete folder in the Code tab's menu, New file asks which folder.

- **Projects** (`views/machines/projects/`): **one tree in every place** (`projectPaths.ts`): folders at any depth
  and projects — **a folder holding `project.json`** (`projectMeta.ts`: title, description, `origin`) — by path, a
  project's id its path and its address (`/<place>/<path>/<file>`). The **shipped examples** are such a tree,
  `examples/<folder>/<project>/` (`project.json` + `.ts` files), type-checked by `tsc -b` (`examples/tsconfig.json`),
  read raw through `import.meta.glob` (`shipped.ts`), read only; **My projects** are the reader's, in IndexedDB
  (database `xstate-online-editor` v2, `idbBackend.ts`; v1's records migrated, their old ids kept as aliases), autosaved.
  Each writable place is a store of one kind (`projectSpace.ts`) over a storage of one interface (`spaceBackend.ts`),
  so a project or a folder moves between places as it is (`transfer.ts`). Routes: `/examples/<path>/<file>`,
  `/projects/<path>/<file>`; the dev server answers a page load under `/examples/` with the app (`vite.config.ts`).
- **The Local folder** (dev only, **`yarn local`**): projects in a folder on disk (`XSTATE_EDITOR_DIR`, default
  `local-projects/`), read and saved through a handler `yarn local`'s dev server mounts under `/__xstate-online-editor/`
  (`plugins/localProjectsStorage.ts`, the same tree on disk), live-reloaded when a file changes on disk; a third
  sidebar place, routes `/local/<path>/<file>`, and Clone / Copy to / Move to asking which place. Never in `yarn dev`,
  Vitest or a build (the build fails if it is).
  [`local-folder.md`](.claude/rules/local-folder.md) has the switch, the routes and the guards.
- **localStorage** keys are `xstate-online-editor.*` (the boilerplate's own `app.language`, `app.theme`, `app.sidebar`).
- **From the boilerplate** (react-mui-app-boilerplate-2026): the shell, the themes and Settings → Appearance, English
  and Hebrew (RTL, the language in the URL), the design-system parts the page imports (`docs/design/README.md`).
- **Self-contained**: nothing is imported or served from outside the repo's root. It began as Settle's app spike
  (`sdlctools/jira-sdlc-machines`, `spike/settle-app` = spike v2, `spike/settle-v3`); spike v2 still holds the full
  design system, the gallery, the theme editor and the other pages, to port back from when needed.
- Dev server: **`http://127.0.0.1:8892`** (`strictPort`).

## Where the detail is

`.claude/rules/`, each file loaded when the work touches its `paths:`; **Read one by hand** when the question is its
subject but the files you are on are not:

| File | Loads when you work on | Covers |
| --- | --- | --- |
| [`shell-and-navigation.md`](.claude/rules/shell-and-navigation.md) | `src/views/main/`, `src/routes.tsx`, `src/App.tsx` | Layout, sidebar tree, routes and `handle`, page titles and focus, **adding a screen** |
| [`theming-and-languages.md`](.claude/rules/theming-and-languages.md) | `src/theme/`, `src/design-system/theme(s)/`, `src/i18n.ts`, `src/languages.ts`, `src/lib/languagePath.ts`, `src/locales/`, `src/main.tsx` | Themes, light/dark, direction and RTL, the language in the URL, catalogs, **adding a theme or a language** |
| [`design-system.md`](.claude/rules/design-system.md) | `src/design-system/components/`, `patterns/`, `src/views/shared/`, `docs/design/` | **Use it before writing UI**; tiers and imports; the house rules the conventions tests enforce |
| [`screens.md`](.claude/rules/screens.md) | `src/views/**` | How a screen is written: title, strings, unsaved work, mirroring, data from a server |
| [`testing.md`](.claude/rules/testing.md) | `src/**/*.test.ts(x)`, `src/test/`, `vite.config.ts` | Vitest's two groups, the helpers, what each test covers, what jsdom can't check |
| [`local-folder.md`](.claude/rules/local-folder.md) | `plugins/localProjectsStorage*.ts`, `src/views/machines/projects/localFolder*.ts`, `.env.local-folder` | `yarn local`: the switch, the storage's routes and guards, live reload, what's left out of a build |

## Commands

**Yarn classic (1.22, `yarn.lock` v1)**; never `npm install` (it would write a `package-lock.json`). Node 24 (on the
author's machine from `fnm`).

```bash
yarn              # install
yarn dev          # http://127.0.0.1:8892 (strictPort); restart after a dependency change ("Outdated Optimize Dep")
yarn local        # the same, with the Local folder on (projects on disk: XSTATE_EDITOR_DIR, default local-projects/)
yarn build        # tsc -b, then vite build into dist/ (the >500 kB chunk warning is MUI / ELK / Monaco; expected)
yarn lint         # oxlint (.oxlintrc.json)
yarn test:run     # every test once (`unit` = *.test.ts, `ui` = *.test.tsx); `yarn test` watches; test:unit, test:ui, test:coverage
yarn theme:bootstrap <id>   # a new theme from a registered one (--help)
```

Before calling a change done: `yarn test:run`, `yarn lint` and `yarn build` (also the type-check, tests included via
`tsconfig.test.json`); CI (`.github/workflows/ci.yml`) runs the same. A change to behaviour comes with a test.
`resolutions` lifts Monaco's DOMPurify pin to 3.5 only to clear `yarn audit`; drop it once Monaco's pin moves past.
No TypeScript 6: `src/test/themeSource.ts` type-checks generated themes with the project's `tsc` (TypeScript 7).

## Core principles

- **Everything mirrors.** Hebrew is right to left: logical properties (`paddingInlineStart`, `marginInlineEnd`,
  `insetInlineStart`), never left/right. Direction-bearing icons (back, forward) flip by hand.
- **No literal user-facing text.** Every string is a key in `src/locales/en.ts` *and* `he.ts` (typed as `typeof en`,
  so a missing key fails `yarn build`). Data (names, a machine's code and states) is shown as written, `dir="auto"`
  (or `dir="ltr"` for code).
- **One owner for the look.** `AppThemeWithLang` derives direction, the emotion cache and the MUI locale from the
  language and holds the theme choice; no second `ThemeProvider` or `CacheProvider`. The one exception is `ForceLTR`
  (`design-system/theme`): a subtree kept left to right under Hebrew (code, a diagram).
- **Colours come from the theme** (`text.secondary`, `background.sunken`, a palette name as `color`), never a hex
  literal in a component.
- **Accessibility is WCAG 2.2 AA**; the shell and shared components carry most of it. Icon-only buttons go through
  `IconAction`.

## MUI questions: the mui-mcp server

`useMuiDocs` for the package, then `fetchDocs` with URLs from what it returned, and answer from that. This is
**MUI 9**: not older versions from memory (`slotProps` replaced most `*Props`).

## Verifying in a browser

A headless Playwright script against `yarn dev` (Playwright is not a dependency: on the author's machine `require` it
from `~/projects/chess-app/chessapp-analyze-v1/node_modules/playwright`; elsewhere install it outside the repo). Keep
the script outside the repo (`/tmp/...`), collect console errors, prefer DOM checks (URL, `document.title`, `dir`,
roles and names) to screenshots, and wait out MUI's transitions before one.

## Git, releases and the hosted site

Branch `development`. Commit and push only when asked. `main` is what is released and hosted:

- **Cut release** (`.github/workflows/cut-release.yml`, Actions → Run workflow, patch / minor / major): branches
  `release/v<next>` from `development`, bumps `package.json`'s version (the footer shows it), opens a **draft** PR into
  `main`. Mark it ready (that runs CI), merge it.
- **Release** (`release.yml`, every push to `main`): if the version isn't tagged, lint, tests and build, then the tag
  `v<version>` and the GitHub release (generated notes); then a PR `main` → `development` (merge it with a merge
  commit). No npm publish: the app is `private`.
- **Site** (`pages.yml`, every push to `main`): built under the Pages path (`vite build --base /xstate-online-editor/`),
  `404.html` a copy of `index.html` so a deep link loads the app; **https://sdlctools.github.io/xstate-online-editor/**.
  The `github-pages` environment allows `main` (and `development`).
