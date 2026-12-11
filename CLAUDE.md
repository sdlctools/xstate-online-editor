# Settle's app — spike v3

**This is Settle's web app** (`app/` in the Settle repo, `sdlctools/jira-sdlc-machines`), **spike v3**: one page,
**Runtime v2**, at `/` (its v2 address, `/machines/runtime-v2`, redirects there with its query). It is spike v2's app
(`spike/settle-app`) cut down to that page and what it needs, on the same latest packages (TypeScript 7, Vite 8,
Vitest 5, MUI 9, react-router 8, XState 5).

- **Runtime v2** (`views/machines/runtime-v2/`): an XState **project** — a folder of TypeScript files whose entry,
  `main.ts`, exports the machine — written in Monaco (`projects/ProjectEditor.tsx`: a model per file, so TypeScript
  reads the project whole; XState's own types), loaded by the project loader (sucrase, relative imports
  resolved as on disk, `views/machines/projects/loader.ts`), drawn (statechart by ELK, the Linear view, the Map) and
  run, seen from any of its actors; it opens on Runtime v2's example, its controls grouped by the events' namespaces.
  It is built from modules of the v2 pages it replaced, kept where they were: `runtime-v1/` (actor picker, session),
  `playground-tabs/` (tabs, the controls' sidebar, Graph tab with zoom, Status, Context, Snapshot), `playground/`
  (compile, chart model and layout, `StatechartDiagram`), `linear/`, `map/`.
- **The projects** (`views/machines/projects/`): the **shipped examples** are real folders, `app/examples/<id>/`
  (`settle.json` + `.ts` files), type-checked by `tsc -b` (`examples/tsconfig.json`), read raw through
  `import.meta.glob` (`shipped.ts`), read only; **My projects** are their clones, in IndexedDB (`projectStore.ts`,
  `idbBackend.ts`), edited, autosaved, reset to what they were cloned from. Both are folders of the shell's sidebar,
  a folder per project and a route per file: `/examples/<id>/<file>`, `/projects/<id>/<file>` (`projectNav.ts`,
  `views/main/navBranches.ts`; `runtime-v2/useOpenProject.ts` reads the address). The dev server answers a page load
  under `/examples/` with the app, not the file there (`vite.config.ts`).
- **Settle's machines among the examples** (each a one-file project, not on disk): `yarn machines` (`scripts/build-machines.mjs`) reads every
  `../machines/*/machine.json` (rules, cases, traces; the config from `engine/gen-xstate.mjs`) into
  `src/views/machines/generated/` (git-ignored); `dev`, `build` and every `test*` script run it first;
  `machineData.ts` reads it through `import.meta.glob`. Decisions come from the repo's own `engine/evaluator.mjs`,
  imported (not copied) by `views/machines/engine.ts` (`vite.config.ts` allows the folder above the app).
- **Kept from the boilerplate** (react-mui-app-boilerplate-2026): the shell (header with the brand *Settle*, a
  sidebar of Runtime v2 and its examples, the optional footer, page titles, one `h1`, a skip link, focus on navigation), the themes
  and Settings → Appearance, English and Hebrew (RTL, the language in the URL), and the design-system components and
  patterns the shell and Runtime v2 import (`docs/design/README.md`).
- **The old spikes stay as the reference**: spike v2, `spike/settle-app` in `~/projects/jsw-worktrees/spike-settle-app`
  (dev server 127.0.0.1:8891): the Machines page and per-machine simulators, the Playground, Playground (tabs),
  Runtime v1, the theme editor, the design gallery, the blog, the MDX editor, the legal and static pages, the item
  examples and the full design system. The repo's `sim/` (127.0.0.1:8890) is the first simulator. Port a piece back
  from v2 when it is needed.
- The dev server is **`http://127.0.0.1:8892`** (`strictPort`; 8891 is spike v2's app, 8890 the old `sim/`).

## Where the detail is

The rest is in `.claude/rules/`, each file loaded only when the work touches its `paths:`, so **Read one by hand**
when the question is its subject but the files you are on are not:

| File | Loads when you work on | Covers |
| --- | --- | --- |
| [`shell-and-navigation.md`](.claude/rules/shell-and-navigation.md) | `src/views/main/`, `src/routes.tsx`, `src/App.tsx` | The layout, the sidebar tree, routes and their `handle`, page titles and focus, **adding a screen** |
| [`theming-and-languages.md`](.claude/rules/theming-and-languages.md) | `src/theme/`, `src/design-system/theme(s)/`, `src/i18n.ts`, `src/languages.ts`, `src/lib/languagePath.ts`, `src/locales/`, `src/main.tsx` | The themes and the stored choice, light/dark, direction and RTL, the language in the URL, the catalogs, **adding a theme or a language** |
| [`design-system.md`](.claude/rules/design-system.md) | `src/design-system/components/`, `patterns/`, `src/views/shared/`, `docs/design/` | **Use it before writing UI**; tiers and imports; the house rules the conventions tests enforce |
| [`screens.md`](.claude/rules/screens.md) | `src/views/**` | How a screen is written: its title, strings, unsaved work, mirroring, data from a server |
| [`testing.md`](.claude/rules/testing.md) | `src/**/*.test.ts(x)`, `src/test/`, `vite.config.ts` | Vitest's two groups, the helpers, what each existing test covers, how to test a screen, what jsdom can't check |

## Commands

The package manager is **Yarn classic (1.22, `yarn.lock` v1)**; never run `npm install` here (it would write a
`package-lock.json` beside `yarn.lock`). On the author's machine Node comes from `fnm`, so run these from a shell
where it is on `PATH`.

```bash
yarn              # install
yarn machines     # the machines' data (../machines → src/views/machines/generated/); dev, build and test* run it first
yarn dev          # http://127.0.0.1:8892 (strictPort); restart it after a dependency change (else "Outdated Optimize Dep")
yarn build        # tsc -b, then vite build into dist/ (the >500 kB chunk warning is MUI / ELK / Monaco; expected)
yarn lint         # oxlint (.oxlintrc.json)
yarn test:run     # every test once (Vitest: `unit` = *.test.ts, `ui` = *.test.tsx); `yarn test` watches
yarn test:unit    # pure logic only
yarn test:ui      # components and screens on jsdom
yarn test:coverage
yarn theme:bootstrap <id>   # a new theme from a registered one (--from, --name, --name-he, --dry-run; --help)
```

`package.json`'s `resolutions` lifts the DOMPurify Monaco pins (3.4.17, two `yarn audit` advisories on
`SAFE_FOR_TEMPLATES`, an option Monaco doesn't use) to 3.5: Monaco's ESM runs its own vendored copy, so the
resolution only clears the audit; drop it once Monaco's pin moves past 3.5.

Before calling a change done: `yarn test:run`, `yarn lint` and `yarn build` (which is also the type-check, test files
included via `tsconfig.test.json`). A change to behaviour comes with a test (`testing.md`).

No TypeScript 6: the theme tests' helper (`src/test/themeSource.ts`) imports a generated theme file through Vitest's
own transform and type-checks it with the project's `tsc` (TypeScript 7) on a scratch project.

## Layout of the source

```text
src/
  main.tsx, App.tsx           boot: i18n first, then the theme provider, then one router per language (appRouter.ts)
  routes.tsx                  every route; each names its screen in handle.title
  i18n.ts, languages.ts       i18next set-up and the language list (en, he)
  lib/languagePath.ts         the language prefix in the URL (/he/...)
  lib/localizedText.ts        { en, he? } data text and its English fallback (the sidebar's data labels)
  locales/en.ts, he.ts        the catalogs; he is typed as typeof en
  theme/                      AppThemeWithLang (theme choice + direction + MUI locale), themeChoice, the header's switches
  design-system/theme/        buildTheme, the RTL/LTR emotion caches, ForceLTR, paletteVar/seriesColor, the accessibility overrides, MUI type augmentation
  design-system/themes/       themes as data (default, highContrast, console), registry.ts, series.ts, knobs → overrides, contrast.ts,
                              codegen.ts (a theme → its file) and bootstrap.ts (what `yarn theme:bootstrap` writes; scripts/theme-bootstrap.js runs it)
  design-system/boundary.test.ts  what the design system may not import (the app, i18n, the router)
  design-system/components/   the kept base components, one folder per section, each section's index.ts its surface
  design-system/patterns/     the kept patterns: trees/ (TreeView), layout/ (SplitPanes)
  views/main/                 the shell: Layout, shellPage, Sidebar, nav registries, route handle, page title, the document's head, unsaved work
  views/shared/               ScreenHeader, InLanguage (words in another language: lang + dir)
  views/settings/             Settings → Appearance
  views/machines/             runtime-v2/ (the page), projects/ (loader, shipped, store, sidebar) and what the page is built from: runtime-v1/, playground-tabs/, playground/, linear/, map/,
                              engine.ts, machineData.ts, generated/ (yarn machines; git-ignored)
  test/                       Vitest setup and helpers, tierConventions.ts (the tiers' house rules), importBoundary.ts, themeSource.ts
examples/                     the shipped example projects (a folder each: settle.json, main.ts, …; examples/tsconfig.json)
docs/design/                  the design system's docs: README (tiers, sections, rules), a doc per section, adding-a-component
scripts/build-machines.mjs    yarn machines; scripts/theme-bootstrap.js, yarn theme:bootstrap
```

## Core principles

- **Everything mirrors.** Hebrew is right-to-left, so use logical properties (`paddingInlineStart`, `marginInlineEnd`,
  `borderInlineEnd`, `insetInlineStart`), never left/right. MUI's own `ml`/`mr`/`left` are flipped by the RTL
  stylis plugin, but logical properties are clearer and are what the code uses. Direction-bearing icons (back,
  forward) flip by hand.
- **No literal user-facing text.** Every string is a key in `src/locales/en.ts` *and* `he.ts`. The Hebrew catalog is
  typed as `typeof en`, so a missing key fails `yarn build`. Data (names, a machine's code and its states) is not
  chrome: show it as written, with `dir="auto"` (or `dir="ltr"` for code).
- **One owner for the look.** `AppThemeWithLang` derives direction, the emotion cache and the MUI locale from the
  language and holds the theme choice; do not add a second `ThemeProvider` or `CacheProvider` that sets any of them.
  The one sanctioned exception is `ForceLTR` (`design-system/theme`): it keeps a subtree left to right under Hebrew
  (code, a diagram) — the LTR cache, `direction` and `dir` for that subtree only, never the language or the theme.
- **Colours come from the theme**: `text.secondary`, `background.sunken`, `primary.main` in `sx`, or a palette name
  as a component's `color` (`StateBadge`), never a hex literal in a component. Light and dark are CSS variables, so a
  colour read from the palette follows the toggle and every theme for free.
- **Accessibility is WCAG 2.2 AA**, and the shell and shared components carry most of it (see `design-system.md`).
  Icon-only buttons go through `IconAction` (its `label` is the accessible name and the tooltip).

## MUI questions: use the mui-mcp server

1. Call `useMuiDocs` for the package the question is about.
2. Call `fetchDocs` for anything more, using only URLs from the content it returned.
3. Repeat until you have what you need, then answer from that content. This project is on **MUI 9**; do not answer
   from memory of older versions (`slotProps` replaced most `*Props` props).

## Verifying in a browser

The assistant can't look at the running app directly. Check behaviour with a headless Playwright script against
`yarn dev`. Playwright is not a dependency here: on the author's machine `require` it from
`~/projects/chess-app/chessapp-analyze-v1/node_modules/playwright`; elsewhere install it outside the repo. Keep the
script outside this repo (`/tmp/...`) and collect console errors as well as screenshots. Prefer DOM checks (URL,
`document.title`, `dir`, roles and names) to screenshots; take screenshots for layout and RTL questions, and wait
out MUI's transitions before one (a button's enabled colour fades in).

## Git

The Settle repo, `git@github.com:sdlctools/jira-sdlc-machines.git`; spike v3 is the branch `spike/settle-v3` (cut from
`spike/settle-app`), in the worktree `~/projects/jsw-worktrees/spike-settle-v3`. Commit and push only when asked.
