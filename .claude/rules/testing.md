---
paths:
  - "src/**/*.test.ts"
  - "src/**/*.test.tsx"
  - "src/test/**"
  - "vite.config.ts"
  - "tsconfig.test.json"
---

# Tests

Loaded when you work on a test, `src/test/` or the Vitest config. The set-up is a trimmed port of the reference app's
(`~/projects/chess-app/chessapp-analyze-v1` on the author's machine: `vite.config.ts` `test`, `src/test/`).

## 1. Running and grouping

Vitest 5 on jsdom, configured in `vite.config.ts` (`test`), with `globals: true` (imports from `vitest` are still
written out). Two projects, split **by file name**, so a test never moves to join one:

| Group | Files | What | Command |
| --- | --- | --- | --- |
| `unit` | `src/**/*.test.ts`, `plugins/**/*.test.ts` | Pure logic: nothing renders (a plugin's test: Node's file system and `node:http`) | `yarn test:unit` |
| `ui` | `src/**/*.test.tsx` | Components and screens rendered on jsdom | `yarn test:ui` |

`yarn test:run` runs both once — about 1,000 tests in ~20 s — (the gate, with `yarn lint` and `yarn build`); `yarn test` watches;
`yarn test:coverage` adds v8 coverage. A test file sits beside what it tests (`Sidebar.tsx` → `Sidebar.test.tsx`).
Test files are type-checked by `tsconfig.test.json` (part of `tsc -b`, so `yarn build` fails on a test's type
error, `plugins/`' included) and excluded from `tsconfig.app.json` and `tsconfig.node.json`.

## 2. What every test starts from — `src/test/setup.ts`

- jest-dom matchers; `asyncUtilTimeout` 5 s (per-test timeout is 20 s in the config).
- i18next initialised (imported, as `main.tsx` does), in English.
- `matchMedia` stubbed: **every query answers no** — a wide window, a light system, no reduced motion. Installed anew
  after each test, so a stub (`stubNarrowViewport`, `stubReducedMotion`) lasts for its own test only.
- `ResizeObserver` stubbed (MUI's autosizing parts construct one).
- After each test: unmount, `vi.restoreAllMocks()`, `localStorage.clear()` (the language, the theme, MUI's colour
  mode), the address back to `/`, the language back to English. So a test that changes any of them needs no cleanup.

## 3. Helpers — `src/test/`

| Helper | Use |
| --- | --- |
| `renderApp(path)` (`renderApp.tsx`) | The real route table under a memory router, in the app's theme: shell + sidebar + screen. Returns `router` too (`router.state.location.pathname`, `router.navigate`). No language prefix: set the language with `i18n.changeLanguage` before rendering. |
| `expectNoAxeViolations(context, options?)` (`axe.ts`) | Fails on any WCAG 2.2 A/AA violation in `context`. `color-contrast` and `target-size` are off (jsdom paints and lays out nothing). For a whole page pass `document.documentElement` and `{ enable: PAGE_STRUCTURE_RULES }`. |
| `stubNarrowViewport()` (`viewport.ts`) | Every `max-width` query answers yes: the shell is under its breakpoint and the sidebar is a drawer. |
| `stubReducedMotion()` (`reducedMotion.ts`) | `prefers-reduced-motion: reduce` answers yes. |
| `describeTierConventions(…)` (`tierConventions.ts`) | A tier's house rules over its source as text (`design-system.md` §3). |
| `loadThemeSource`, `typecheckThemeSource` (`themeSource.ts`) | A generated theme file loaded back (written to a scratch `.ts` and imported through Vitest's transform) and type-checked under `tsconfig.app.json` by the project's `tsc` (TypeScript 7) on a scratch project — no compiler API. |
| `createProjectEditor`, `fakeEditorOf`, `fakeMonaco` (`fakeMonacoHost.ts`) | Monaco's stand-in (jsdom can't run Monaco): `vi.mock("…/projects/monacoHost", () => import("…/test/fakeMonacoHost"))`. The editor is a named `textbox` (marked read only), its text the file on screen; `fakeEditorOf(box).type(text, path?)` edits as the reader, `.goToDefinition(path, line, column)` asks the page's opener, `.revealed` is the last place shown; `fakeMonaco` holds the theme, the loader's marker and the options the page set. Monaco itself is checked in a browser |
| `fakeLocalFolder(…)` (`fakeLocalFolder.ts`) | The Local folder on a pretend disk: the real store (`projectSpace.ts`) over the memory backend (`spaceBackend.ts`, judged as every place is), the dev server's events stood in for. `resetLocalFolder(local.store)` turns it on (setup turns it off after each case); `changeOnDisk`, `changeTreeOnDisk`, `setDown`, `disk` (`get`, `has`, `folders`), `calls` (`local-folder.md` §5). My projects over a tree of a test's own: `resetMyProjects(memorySpaceBackend({ projects, folders, aliases }))` |
| `importSpecifiersOf`, `resolveSpecifier`, `namedImportsOf`, … (`importBoundary.ts`) | A file's imports as text — `from`, side-effect, dynamic and `import.meta.glob` — comments ignored, relative paths resolved: what the boundary tests check (oxlint has no boundary rule). |

To render one component rather than the app, wrap it in `<AppThemeWithLang>` (and a `MemoryRouter` if it links), as
`Sidebar.test.tsx` does.

## 4. What is covered

| File | Covers |
| --- | --- |
| `lib/languagePath.test.ts`, `i18n.test.ts` | The language prefix maths; `asAppLanguage`; the stored language |
| `locales/locales.test.ts` | Same keys in both catalogs, nothing left untranslated (bar the brand, "xstate-online-editor") or empty, and every key the sidebar, the routes' titles and the themes' names use exists in both |
| `views/main/navTree.test.ts` | The builder and both folds on a fixture; `folderPath`/`folderChain`; data labels and destination folders; the shipped tree (Runtime v2, then the Examples folder); `keepSearch` |
| `views/main/routeHandle.test.ts` | Title key, screen identity, page title composition, `descriptionKeyOf`, the sidebar a route asks for |
| `views/main/DocumentHead.test.tsx` | The document's `<title>` and description, once each, in both languages |
| `routes.test.tsx` | Every screen route has a `pages.*` title; every sidebar entry has its own route; `/` is Runtime v2 and `/machines/runtime-v2` redirects; the removed pages are not found; `*` is last |
| `design-system/themes/registry.test.ts` | The registry's ids, labels, fallbacks, required accessibility colours |
| `design-system/themes/contrast.test.ts` | **Every theme at WCAG AA in light and dark** (`contrast.ts`: text 4.5:1 on page/paper/sunken and on a hovered row, `contrastText` on each palette colour, the focus ring, control border and the eight series colours 3:1; high contrast's series 4.5:1) |
| `design-system/themes/codegen.test.ts`, `bootstrap.test.ts`, `themeBootstrapScript.test.ts` | The theme generator: every theme's file loads back deep-equal and compiles (`test/themeSource.ts`); `yarn theme:bootstrap`'s files over the real registry and catalogs, its refusals, and the script run for real on a temporary copy (`--root`) |
| `design-system/theme/paletteVar.test.ts`, `ForceLTR.test.tsx` | `paletteVar` and `seriesColor`; a left-to-right subtree under Hebrew |
| `design-system/boundary.test.ts` | Nothing in the design system imports the app (`views`, `lib`, `locales`, `i18n`, the shell), `react-i18next` or the router; no pattern in a base component — probes, then every file |
| `design-system/**/<Name>.test.tsx` | Each kept component: its roles and names, keyboard, every variation's prop, its ids, axe (`PanelTabs`: closing tabs too — the ×, Delete, a middle click, the close button, the focus after) |
| `design-system/components/conventions.test.ts`, `patterns/conventions.test.ts` | The house rules over the source, per component (`src/test/tierConventions.ts`, see `design-system.md` §3) |
| `design-system/components/a11y.test.tsx` | The accessibility contract: required names (`@ts-expect-error` cases), a busy confirm, keyboard, a dialog's focus |
| `theme/AppThemeWithLang.test.tsx`, `theme/LanguageSwitch.test.tsx` | Direction, MUI locale and `dir`/`lang` follow the language; the theme choice; reduced motion; switching rewrites the address and asks while work is unsaved |
| `views/main/Sidebar.test.tsx` | The shipped rows (Runtime v2, Examples, My projects, no ⋮ on a place), an example's chain open and marked, a project's badge, My projects' folders and their ⋮ menu (rename, move, delete, judged before they are sent; no New folder), in Hebrew too; over a fixture tree: the open chain follows the route, `aria-current`, one folder open, nesting, destination folders (a link and a chevron), data labels in Hebrew and marked English; axe |
| `views/main/sidebarCollapse.test.tsx` + `sidebarState.test.ts` | The rail of icons and its folder menus (fixture); the collapse toggle and its stored choice; a screen asking for the rail (a route of the test's own; Runtime v2 no longer does); Settings in the header |
| `views/main/Layout.test.tsx` | Landmarks, the brand, page title and `main`'s name, one `h1`, focus on navigation, skip link, colour toggle, not-found, the drawer under the breakpoint, whole-page axe |
| `views/settings/AppearanceTab.test.tsx` | Redirects to the tab, theme radios (apply, store, reopen), colour mode incl. system, axe |
| `views/machines/runtime-v2/*.test.ts(x)` | Runtime v2: the home page and its old address, an example's address (loaded, marked, Back and Forward, file tabs, the old ids, unknown), the Code tab's tabs (opened on demand, closed by `PanelTabs`' ×, Delete, a middle click and its Close button, never the entry), New file at their end (off on an example), a project's own folders (New folder, kept empty, a new file put in one, Rename folder, Delete folder, the Local folder's on disk), the header's trail to the project (its place and folders links to their pages, the query kept), its `h1` and the page title (an example, another folder's, a clone), a folder's page (`FolderView.test.tsx`: a place's top and a folder, the cards and their maps, a folder's glimpse (tiles by count, "+N" past four, empty), down by a card and up by the trail, New folder and the cards' ⋮, the folder on screen renamed or deleted, the examples read only, code that doesn't compile, the Local folder down, Hebrew, axe), the Actor select in the sidebar and on its rail, the project as a folder in the sidebar, read only and Clone ("(yours)", "(yours 2)"), a clone's autosave and reload, new / rename / delete file, an error's file and line, the editor (Monaco's stand-in, `src/test/fakeMonacoHost.ts`: go to definition opens the file's tab at its place, the loader's error as a marker, edits to several files at once, light/dark), Reset changes, rename and delete project, move it to a folder (its address and tabs following) and copy it, the page following a folder renamed in the sidebar, a clone's address from before paths; its example project run through its station, the grouped controls and internal events, the snapshot; the sidebar's robot icons and their tooltips (English, Hebrew, a clone's edit), the Actor select's file names; `eventGroups` |
| `views/machines/runtime-v1/runtimeV1.test.ts` | The actors' tree, the session seen from an actor, each context before the last event (`contextBefore`), v1's example project |
| `views/machines/projects/*.test.ts` | The loader (resolution, cycles, the allow-list, errors with file and line, an import outside refused; every file run in one cache); which files define a machine (`machineExports`: a machine, none, two, types only, a throw, a re-export; Runtime v1's and v2's) and its store (`machineFiles`: the shipped ones, a clone's change after the delay); the files' icons and hints, the places' branches (`projectNav`: folders nested and empty, projects, a project's own folders, ids, actions); the shipped projects (the glob reads the tree on disk, each compiles, `tsc` type-checks `examples/`); the tree's rules (`projectPaths`: names, depth, addresses, moves) and `project.json` (`projectMeta`, round trip); the storage over entries and version 1's records moved in (`spaceBackend`; IndexedDB itself is checked in a browser: no `fake-indexeddb`); the place's store (`projectSpace`: writes, folders, moves, live reload, a project between places); file names and operations, a project's own folders (all of them, the empty ones kept, their names), clone titles; the editor's pure part (`editorSetup`: model URIs, the TypeScript settings against `examples/tsconfig.json`, the extra libs read from the installed `xstate`, the loader's error → marker, the palette → Monaco theme) and its wrapper (`ProjectEditor.test.tsx`, over the fake: loading, edits, read only, outside changes vs a keystroke's, markers, LTR under Hebrew). `src/test/exampleFiles.ts` reads an example from disk for a test; `setup.ts` gives each case a fresh store |
| `plugins/localProjectsStorage.test.ts`, `views/machines/projects/localFolder*.test.ts`, `runtime-v2/LocalFolder.test.tsx` | The Local folder (`yarn local`): the handler's routes and refusals on real temp folders and behind `node:http`, its watcher's side, its mount ahead of Vite's CORS, the build check; the client's results and the store (down, writes, retries, live reload); the switch; the page with a fake folder, and with it off (`local-folder.md` §5) |
| `views/machines/input/*.test.ts(x)` | The Input tab: a machine's input schema read and checked, the form as data (kinds, labels, defaults, a value there and back, problems at their fields), objects of a like shape as a table, and the tab on the page (its place and mark, started again, Back and Reset, a wrong value, unsaved work until started with, per project and moved, dropped, a machine without it, Hebrew) |
| `views/machines/playground-tabs/*.test.ts(x)`, `playground/*.test.ts(x)`, `linear/`, `flow/`, `map/` | The Graph tab's zoom (over the starter example), the Context tab (`valueTreeModel`: what opens, kinds, trimming, changes; the tab: both views, the address, the run followed, per actor, none, not JSON, Hebrew), compile / chart model / statechart, the Linear view's model, the Flow view's (its model over `src/test/researchJob.ts` and every machine of the shipped examples: no transition dropped; its words; its layout's geometry, in one line and in rows, at every width; the view itself, wrapped too), the Map's model and tree |

## 5. Writing a test

- Query by **role and accessible name** (`getByRole("link", { name: "Settings" })`), as a screen reader would; use
  `getByTestId` only for what has no role (a preview, a container). Names are the English catalog's strings; a
  Hebrew test switches language first and uses Hebrew names.
- Interact with `userEvent.setup()`, not `fireEvent`.
- A new screen gets at least: it renders under its route with its `h1` and page title, its main interaction, and
  `expectNoAxeViolations` over it. Add a Hebrew case when it has its own layout (anything not mirrored by the shell).
- Mock data at the module boundary, not `fetch`: a client in `src/api/` (`vi.mock("../../api/items")`); screens
  never call `fetch` directly, so the module is the seam.
- **jsdom can't check visuals**: no layout, no painting, and MUI's colours and fonts are CSS variables jsdom does not
  resolve (`getComputedStyle` returns `var(...)` or the user-agent default). Colours are covered by `contrast.test.ts`;
  layout, RTL mirroring and fonts are checked in a real browser (`CLAUDE.md`, "Verifying in a browser").
- A contrast failure is fixed in the theme's tokens with the smallest change, never by loosening the check.
