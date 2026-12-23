---
paths:
  - "src/views/**"
---

# Writing a screen

Loaded when you work anywhere in `src/views/`. Adding the route and the sidebar entry is in
`shell-and-navigation.md` §5; this file is the screen itself.

## 1. Shape

- **Build from the design system** (`design-system.md` §1, `docs/design/README.md`): a confirm is
  `ConfirmDialog`, an empty pane `EmptyState`, a field `TextInputField` / `SelectField` / …, an outcome
  `useSnackbar()`. What v3 dropped (tables, `MissState`, …) is on spike v2, to port back; write a new component only
  when none fits there either, and then in the design system (`docs/design/adding-a-component.md`).

- One file per routed screen, `src/views/<module>/<Name>Main.tsx`, default export. Pieces only that screen uses sit
  beside it in the same folder; pieces two modules share go to `views/shared/`, and domain-free ones to
  `design-system/components/` (`design-system.md`).
- Start with `<ScreenHeader title={t("pages.<name>")} subtitle=... actions=... />`. It renders the page's visible
  `h1` and tells the shell to drop its hidden one. A screen without a visible title renders nothing and the shell's
  hidden `h1` stays.
- A screen whose title *is* a record (Runtime v2: the project open) renders that name as its `h1` (a trail whose current
  item is the heading: `Breadcrumbs`' `currentComponent="h1"`, calling `useOwnPageHeading`) and calls
  `usePageTitle(name, { alone: true })`, so the page title is `"<name> — <app>"` and `main`'s name the heading's.
- A screen showing one record (an item, a document) calls `usePageTitle(record?.name)` near the top, before any early
  return, with whatever it knows so far (`undefined` while loading). The page title becomes
  `"<name> — <screen> — <app>"`.
- The shell gives `<main>` its padding and scrolling. Don't set `height: 100vh` or a second scroll container for the
  whole screen; an inner region that scrolls on its own needs `minHeight: 0` on its flex ancestors.
- Settings is one screen with a tab per route segment (`/settings/:tab`, `SettingsMain.tsx`): a new tab is an entry in
  its `TABS`, a `<Name>Tab.tsx` beside it (as `AppearanceTab.tsx`) and a branch in the render (Settings is reached from the header's gear, not the sidebar; with a second tab it needs tabs of its own on the screen). An unknown tab redirects to the first.

## 2. Text and direction

- Every user-facing string through `useTranslation().t`, with keys in **both** `locales/en.ts` and `he.ts`, grouped
  under the screen's name. Interpolate with `{{name}}`; i18next's escaping is off because React escapes.
- Logical properties only (`paddingInlineStart`, `marginInlineEnd`, `textAlign: "start"`). Icons that point a
  direction (arrows, chevrons for back/forward) must flip in RTL; MUI icons don't flip by themselves.
- Content that is LTR whatever the language (an id, a file path, a CLI flag, a timestamp like `00:12.5`) gets the
  `dir="ltr"` **attribute**, not `direction: ltr` in `sx` (the RTL plugin flips that declaration), and
  `fontFamily: "monospace"` from `theme.typography.fontFamilyMonospace` where it is machine text.
- Scripts, segments and labels the user writes are data, not chrome: show them as written, and give multi-line text
  `dir="auto"` so a Hebrew script reads right-to-left inside an English UI and vice versa.

## 3. Unsaved work

A screen holding edits in memory (an editor, a half-filled form) calls `useUnsavedWorkGuard(dirty)` from
`views/main/unsavedWork.ts`. While `dirty` is true the browser asks before reload/close, and the language switch asks
before remounting the screen. Pass `false` as soon as the work is saved.

## 4. The one screen

Runtime v2 (`views/machines/runtime-v2/RuntimeV2Main.tsx`, the home page `/`) is the screen to copy from: an
`h1` the project's title, the last crumb of its header's trail (`runtime-v2/ProjectHeader.tsx`), `SplitPanes` with a
sidebar of the Actor select and the controls (`playground-tabs/PlaygroundSidebar`, each with its rail entry),
`PanelTabs` whose tab, view and sidebar state live in the address (`useSearchParams`), the machine's code in
Monaco (`projects/ProjectEditor.tsx`, Monaco itself lazily in `projects/monacoHost.ts`, the pure part in
`projects/editorSetup.ts`), compiled by sucrase (`playground/compile.ts`), drawn by ELK
(`playground/StatechartDiagram`, `chartLayout.ts`) or as the main path (`linear/`; `flow/`, a card per step, `docs/flow-view.md`), mapped (`map/`), and run by an
XState actor seen from any of its actors (`runtime-v1/actors.ts`, `session.ts`), started with the input its machine
declares, chosen in the Input tab (`input/`, `docs/input.md`; what is typed and not started with is unsaved work). The Context tab (`playground-tabs/ContextTab.tsx`) has two of its own, the
choice in the address (`?context=json`; nothing for the default): Key-value (`ValueTree.tsx`, `valueTreeModel.ts`: rows that open, what the last event changed marked, from
`RuntimeSession.contextBefore`; what is open is the page's, per project and actor) and JSON. What it runs is a **project**
(`views/machines/projects/`, a folder holding `project.json` in a place's tree of folders, `projectPaths.ts`): the
address names its place, its path and the file open (`/examples/<path>/<file>`, a shipped example, read only;
`/projects/<path>/<file>`, the reader's, in IndexedDB; `/local/<path>/<file>`, one on disk under `yarn local`,
`local-folder.md`; `runtime-v2/useOpenProject.ts`), the header shows where the project is (`PlaceTrail`, the
design system's `Breadcrumbs`: the place and its folders, each a link to **its folder's page**, then the project). A
folder's address (`/projects/team`, `/examples/basics`, a place's top `/projects`) is that page
(`runtime-v2/FolderView.tsx`, chosen by `useFolderAddress.ts`): its folders and its projects as cards — a folder's a
gallery's glimpse of the projects in it (up to four maps, the last under "+N"), a project's its machine drawn small (`map/MapPreview.tsx`, compiled after paint, `useProjectPreview.ts`), New folder in the folder on
screen, the cards' ⋮ (`folderActions.ts`); a folder renamed while on screen is followed, a deleted one left for the
nearest still there. The sidebar stays the tree to browse without changing the page; the Code tab the files opened in tabs and the project's operations (`ProjectCodePane.tsx`,
`ProjectDialogs.tsx`: the design system's `ConfirmDialog`, `TextInputField`, `RadioGroupField`, `AnchoredMenu`,
`IconAction`; New file in a folder of the project's, picked, and New folder / Rename folder / Delete folder: a project's own folders
are real, empty ones kept, `projectFiles.ts`' `projectFolders` / `emptyFolders`; move to a folder, copy or move to
another place, `transfer.ts`), and a project's edits save themselves
to its place (`projectSpace.ts`), declared as unsaved work until they are. The shipped list reads `examples/` (`projects/shipped.ts`).

## 5. Data from a server

Runtime v2 reads modules (its example projects); a screen that talks to a server keeps this shape:
- Put the client in `src/api/` (base URL from `import.meta.env.VITE_API_BASE_URL`, declared in `src/globals.d.ts`
  and documented in the README), with typed functions per resource. Screens call those functions, never `fetch`
  with a hand-written URL, so a test mocks the module (`testing.md`).
- Take the types from the server's schema (OpenAPI, if it has one) rather than guessing field names.
- Show loading, empty and error states. Work the server does in the background changes status on its own: refresh or
  poll rather than assuming a request finishes it.
- Server error messages are usually English: show them as data (`dir="auto"`), next to a translated explanation.
