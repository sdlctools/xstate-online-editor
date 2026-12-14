---
paths:
  - "src/views/main/**"
  - "src/routes.tsx"
  - "src/App.tsx"
---

# The shell, the sidebar and the routes

Loaded when you work on `src/views/main/`, `src/routes.tsx` or `src/App.tsx`. Ported from the reference app's
`views/main/` (`~/projects/chess-app/chessapp-analyze-v1/src/views/main/` on the author's machine), less its board
machinery.

## 1. The shell — `Layout.tsx`

`DefaultLayout` is the root route's element; every screen is a child route rendered through its `<Outlet />`.

```text
SkipLink                         first tab stop, visually hidden until focused; moves focus to <main>
Header (AppBar)                  [menu button, compact only] brand link to "/", version badge ... GitHub, LanguageSwitch, ColorModeIconDropdown, Settings
row
  sidebar rail, 280 px (56 px collapsed)  or, under the breakpoint, NavDrawer opened from the header (same <SideBar/> inside)
  <main id="main-content">       the screen; it scrolls, not the window; p: { xs: 2, md: 3 }
Footer                           only when SHELL_OPTIONS.footer (off here): the version (__APP_VERSION__, from package.json)
```

- **The footer is optional** — `SHELL_OPTIONS` in `shellOptions.ts` is the shell's switchboard, and `footer` is
  `false` in the boilerplate, so the sidebar and `<main>` reach the window's foot. An app that wants the strip sets it
  to `true`; `Footer.tsx` stays either way. With it on, the root box also sets `--shell-footer-height`
  (`SHELL_FOOTER_HEIGHT_VAR`, `FOOTER_HEIGHT_PX`), which the design system's `FloatingAction` floats above; without
  it the variable is unset and the button sits 16 px above the window's foot. `Layout.test.tsx` covers both.
- **One breakpoint**, `useShellCompact()` (`shellCompact.ts`, MUI `md`). It is a media query in JS because what
  changes is the element, not only its style: under it the rail is a drawer, mounted only while open.
- **The drawer closes** on every navigation (`location.key` changes, a link to the current route included) and when
  the window grows past the breakpoint. Both are adjusted **during render** against the last-seen value, not in an
  effect: an effect paints the open drawer for a frame first.
- The root box is `height: 100vh; overflow: hidden`, and every flex child that must shrink has `minHeight: 0` /
  `minWidth: 0`. Remove one and the row grows past the viewport instead of scrolling inside `<main>`.
- Under the breakpoint the brand name is `visuallyHidden`, not removed: it stays the home link's accessible name.
  The brand is `BrandLink.tsx`: the logo (`AppLogo.tsx`, line art in the text's colour; `public/favicon.svg` is the
  same drawing) and the name, a link home, then the version (`__APP_VERSION__`), a pill linking to its release notes
  on GitHub. The header's GitHub link and the release URL come from `repository.ts`; both open in a new tab. The skip
  link is `SkipLink.tsx`.

What the shell owes a page is one hook, `useShellPage()` (`shellPage.tsx`): the head (`DocumentHead`: `<title>` and
the description), the title, `main`'s id / ref / name, the hidden `h1` unless the screen renders its own, the skip
link's target and the focus on a navigation (§2). A layout that **mounts because of a link** counts that as a
navigation (the router's `PUSH` / `REPLACE`) and moves the focus; a first load or the history (`POP`) does not. A
second layout (spike v2 had `FullPageLayout`, for a page with no sidebar) would use the hook too.

## 2. Routes — `routes.tsx` and `routeHandle.ts`

Every screen route carries `handle: { title: "pages.<name>" }` (a catalog key). The shell turns it into:
- the document title, `"<detail> — <screen> — <app>"` (`pageTitleOf`), rendered as `<title>` (React 19 hoists it);
- the `main` landmark's `aria-label`;
- a visually hidden `<h1>`, unless the screen renders its own (`useOwnPageHeading`, which `ScreenHeader` calls).

The title key is also the **screen's identity** (`screenIdOf`): moving to a route with a different title moves focus
to the new page's `h1` after a tick (so a screen reader announces it); moving between routes with the same title
(Settings tabs) leaves focus alone. Not on first load.

`pageTitle.ts` is a small external store (`useSyncExternalStore`) so a screen can add a record's name
(`usePageTitle(name)`) without re-rendering the shell; `usePageTitle(name, { alone: true })` puts it in the screen's
place ("<name> — <app>", Runtime v2's project). Both hooks are no-ops outside the shell.

A handle may also give the page's `description` (a catalog key, else `app.description`) for its
`<meta name="description">`.

A handle may also say `sidebar: "collapsed"`: the screen needs the room, so it opens with the sidebar narrowed
to its rail (`asksCollapsedSidebar`, §4); no shipped route asks now (Runtime v2 did until its examples moved into the
sidebar; `sidebarCollapse.test.tsx` tests it over a route of its own). On a parent route it covers its children.
`sidebar: "expanded"` is the opposite (wide whatever the reader's choice, `asksExpandedSidebar`), and
`sidebarScope: "<folder>"` fills it with only that folder's contents, every folder open (`folderContents`,
`Sidebar`'s `expandAll`); no shipped route uses either.

The home page (`index`) is Runtime v2, lazy; its old address, `/machines/runtime-v2`, redirects there with its
query. The last child is `path: "*"` → `NotFoundMain`, inside the shell so the sidebar is still there. Keep it last.

## 3. One router per language — `App.tsx`

The language is in the URL (see `theming-and-languages.md`), and a router can't change its `basename`, so `routerFor`
(`src/appRouter.ts`) makes a new browser router when the language changes and disposes the old one. `RouterProvider` is keyed on the
language, so screens **remount** on a language switch. That is why the switch asks first while a screen holds unsaved
work (`unsavedWork.ts`).

Links inside the app are written without the prefix (`<Link to="/settings">`); the basename adds `/he`.

## 4. The sidebar — `navFolders.ts`, `navItems.ts`, `navTree.ts`, `Sidebar.tsx`

A folder tree over the routes. A folder never appears in a URL.

| Layer | File | Owns |
| --- | --- | --- |
| Data | `navFolders()` | Folders: `{ id, labelKey, label?, icon, to?, children?, singleEntry?, pinToBottom?, keepFolder?, hint?, note?, actions? }` |
| Data | `navItems()` | Screens: `{ to, labelKey, label?, icon, folder, keepSearch? }`, in display order |
| Data | `navBranches()` | Folders made from data: `{ folder, items }`, one folder (sub-folders at any depth) and its generated screens; `folder` joins `navFolders()`, `items` join `navItems()` |
| Builder | `navTree.ts` | `buildNavTree`, the two folds, `folderPath`, `folderChain`, `navLabelOf` |
| Renderer | `Sidebar.tsx` | Recursive `TreeRow`: folders are `aria-expanded` toggles, screens are links |

Both registries are **functions**, so a dev-only entry can be a spread gated on `import.meta.env.DEV`. The shipped
tree is three rows: the `runtime` folder, `singleEntry`, holding Runtime v2 (`/`), then a branch per **place** of
projects (`navBranches.ts`), each made the same way by `views/machines/projects/projectNav.ts` (`placeNavBranch`) from
its tree (`projectPaths.ts`: folders, and projects — a folder holding `project.json` — by path): **Examples** (the
shipped ones, `/examples/<path>/<file>`), **My projects** (the browser's, `/projects/<path>/<file>`; always drawn, a
line in it, `note`, while it holds nothing), and under `yarn local` only **Local folder** (`localNavBranch`,
`local-folder.md`: its tooltip the folder's path, `hint`; a line when it holds nothing, is loading, or its server
isn't answering; `/local/<path>/<file>`). In each, **the folders**, nested at any depth, empty ones too, before the
projects, by name (`keepFolder`, the folder's own name a data label); **a project**, a **destination folder** (its name
links to its entry, a badge on its folder icon: `ProjectFolderIcon`); in that its files, each by its name, in folders
of their own for a project's folders (`lib/utils.ts` in `lib`, an outlined icon, `FILE_FOLDER_ICON`); every link keeping
the page's query (`keepSearch`, on a destination folder too: the tab, the view); titles and names are data labels.
The places' data change while the page is open, so `Sidebar` subscribes to them (`subscribeNavBranches`) and builds
the tree anew (`navTree(data)`); a route whose chain changed with the data (a reload at a project's address, which had
none before) opens its new chain then. Folder ids never meet: a folder of the tree's ends in `/` (`local/team/`), a
project's is its place's and its path, a project's own folder is the project's, `//`, its path (`projects/team/flow//lib`).
A new example is a folder in `examples/` holding a `project.json`, nothing here.
The rest of the machinery (destination folders, the rail's menus of a destination) is kept and tested over fixture
trees (`Sidebar.test.tsx`, `sidebarCollapse.test.tsx`, `navTree.test.ts`).

- **`singleEntry`** (Runtime v2's folder): a top-level folder with exactly one screen renders as one row under the *folder's*
  name and icon, straight to the screen. Any other shape and the flag is ignored.
- **A sub-folder with one screen** is drawn as that screen (`collapseLeafCategory`) unless `keepFolder`. Applied below
  the top level only; the top level is folded only by `singleEntry`.
- **Data labels** (`label: { en, he? }`, `lib/localizedText.ts`): a node named by data rather than the catalog.
  `navLabelOf` picks the reader's language, else English, and the row marks an English fallback with `InLanguage`
  (`lang` + `dir`). `labelKey` stays (it names the kind; `locales.test.ts` checks it).
- **A destination folder** (`to`): a page of its own as well as a grouping. Its name is a link to `to`
  (`aria-current` there), a chevron `IconAction` beside it ("Open/Close <name>", `aria-expanded`) toggles it; being
  on its page opens it (`folderPath` matches a folder's `to`, the folder included). It is never folded into a single
  screen, and on the rail its menu starts with its own page.
- **A folder's `actions`** (`NavAction`: `{ id, labelKey, values?, onSelect }`): a ⋮ `IconAction` beside its row ("Actions
  for <name>", `aria-haspopup="menu"`) opening the design system's `AnchoredMenu`, in the wide sidebar and the drawer
  (not on the rail). My projects' and the Local folder's folders have them (Rename, Move, Delete: `folderActions.ts`;
  New folder is the folder page's alone); their questions are the branches' (`NavBranchesHost`, `FolderDialogs.tsx`),
  mounted beside the tree (and in a folder's page; the first mounted asks), so the shell knows nothing of projects.
- **A folder's `hint` and `note`**: `hint` is its row's tooltip and accessible description (as a screen's, MUI's
  `describeChild`); `note` a line of words before its contents (`role="status"`), and on the rail its menu's first,
  disabled entry. The Local folder uses both.
- **`pinToBottom`**: a folder rendered at the sidebar's foot under a divider; the rows above scroll, the foot doesn't.
  No shipped folder uses it now.
- **Settings is not in the sidebar**: it is the app's own chrome, a gear icon at the header's end
  (`layout-settings-link`, to `/settings`). The header's start is the brand's alone (plus, under the breakpoint, the
  button that opens the drawer).
- **One chain of folders is open at a time, and the route decides which.** It is re-derived from the pathname during
  render (not in an effect); a path that is no screen in the tree (`/settings`) leaves it alone.
  Clicking a folder opens the chain down to it; clicking the open one closes it and everything below. The one
  exception is a scoped sidebar (`expandAll`): every folder starts open and each toggles alone.
- **The active row is an exact pathname match** (`"/"` would prefix everything).
- **Depth is `paddingInlineStart`**, so the tree indents correctly in RTL.
- **Wide or collapsed** (above the breakpoint; under it the sidebar is a drawer, always whole). The sidebar's last row
  (`CollapseToggle`, `layout-nav-toggle`: `«` alone, at the row's end in line with the folders' arrows, mirrored on
  the rail and under RTL) narrows it to a 56px **rail**: each top-level entry's icon, named by a tooltip; a screen is a
  link, a folder opens a menu of every screen under it (the design system's `NavRail`, fed by `railItemsOf` over `screensUnder`). The width on a screen is decided
  in `sidebarState.ts`: the reader's standing choice (`localStorage` `app.sidebar`; wide on a first visit), unless the route asks
  for `sidebar: "collapsed"`. There the reader can still widen it, for that stay only: a screen's request never
  rewrites their choice, and leaving the screen restores it. A new top-level entry needs a distinct icon, since on the
  rail the icon is all there is.

## 5. Adding a screen

1. The screen component in `src/views/<module>/<Name>Main.tsx` (see `screens.md`).
2. Its route in `routes.tsx` with `handle: { title: "pages.<name>" }`, before the `*` route; plus
   `sidebar: "collapsed"` if it needs the width.
3. `pages.<name>` in **both** `src/locales/en.ts` and `he.ts`.
4. If it belongs in the sidebar: an entry in `navItems()` with a `nav.<name>` key (both catalogs), filed under an
   existing folder or a new one in `navFolders()` (`nav.folders.<id>`, both catalogs). A second screen beside
   Runtime v2 makes its folder a group of two rows, or gets a folder of its own; update the shipped-tree tests.
5. `yarn build && yarn lint`, then check it in a browser in English and Hebrew.
