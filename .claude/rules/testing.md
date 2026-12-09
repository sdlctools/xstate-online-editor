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

Vitest 4 on jsdom, configured in `vite.config.ts` (`test`), with `globals: true` (imports from `vitest` are still
written out). Two projects, split **by file name**, so a test never moves to join one:

| Group | Files | What | Command |
| --- | --- | --- | --- |
| `unit` | `src/**/*.test.ts` | Pure logic: nothing renders | `yarn test:unit` |
| `ui` | `src/**/*.test.tsx` | Components and screens rendered on jsdom | `yarn test:ui` |

`yarn test:run` runs both once — about 2,000 tests in ~15 s — (the gate, with `yarn lint` and `yarn build`); `yarn test` watches;
`yarn test:coverage` adds v8 coverage. A test file sits beside what it tests (`Sidebar.tsx` → `Sidebar.test.tsx`).
Test files are type-checked by `tsconfig.test.json` (part of `tsc -b`, so `yarn build` fails on a test's type
error) and excluded from `tsconfig.app.json`.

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
| `describeTierConventions(…)` (`tierConventions.ts`) | A tier's house rules over its source as text (`design-system.md` §3); a tier whose sections may be empty (the blocks) still runs its registry check. |
| `importSpecifiersOf`, `resolveSpecifier`, `namedImportsOf`, … (`importBoundary.ts`) | A file's imports as text — `from`, side-effect, dynamic and `import.meta.glob` — comments ignored, relative paths resolved: what the boundary tests check (oxlint has no boundary rule). |

To render one component rather than the app, wrap it in `<AppThemeWithLang>` (and a `MemoryRouter` if it links), as
`Sidebar.test.tsx` does.

## 4. What is covered

| File | Covers |
| --- | --- |
| `lib/languagePath.test.ts`, `i18n.test.ts` | The language prefix maths; `asAppLanguage`; the stored language |
| `lib/download.test.ts` | Saving a made file: the anchor clicked and removed, the URL revoked a tick later, a refusal reported not thrown, text and JSON bodies; `fileSlug` (accents, Hebrew, fallback) |
| `locales/locales.test.ts` | Same keys in both catalogs, nothing left untranslated or empty, and every key the sidebar, the routes' titles and the themes' names use exists in both |
| `views/main/navTree.test.ts` | The builder and both folds on a fixture; `folderPath`/`folderChain`; the shipped tree's shape |
| `views/main/routeHandle.test.ts` | Title key, screen identity, page title composition; `pageMetaOf`, `descriptionKeyOf`, `preloadMatches` |
| `views/main/documentHead.test.ts`, `DocumentHead.test.tsx`, `staticPages.test.ts` | The document's head (`static-pages.md` §5): the tags with and without `VITE_SITE_URL` (`vi.stubEnv`), through the real routes in both languages; the static pages' list |
| `routes.test.tsx` | Every screen route has a `pages.*` title; every sidebar entry has its own route; `*` is last |
| `design-system/themes/registry.test.ts` | The registry's ids, labels, fallbacks, required accessibility colours |
| `design-system/themes/contrast.test.ts` | **Every theme at WCAG AA in light and dark** (`contrast.ts`: text 4.5:1 on page/paper/sunken and on a hovered row, `contrastText` on each palette colour, the focus ring, control border and the eight series colours 3:1; high contrast's series 4.5:1) |
| `design-system/theme/paletteVar.test.ts` | `paletteVar` and `seriesColor`: a CSS variable under the app's theme, the colour under a one-scheme theme, slots wrapping, the fallback; eight distinct series colours per theme and scheme |
| `design-system/theme/ForceLTR.test.tsx` | Under Hebrew the subtree is left to right (theme direction, LTR cache, `dir`) and keeps the outer colour variables; nothing changes under English |
| `design-system/boundary.test.ts` | Nothing in the design system imports the app (`views`, `lib`, `data`, `blocks`, `locales`, `i18n`, the shell) or `react-i18next` (bar the gallery); no pattern in a base component; the router only in `useTableUrlState` and the gallery — probes, then every file |
| `theme/AppThemeWithLang.test.tsx` | Direction, MUI locale and `dir`/`lang` follow the language; the theme choice (stored, unknown ids ignored); reduced motion |
| `theme/LanguageSwitch.test.tsx` | Switching rewrites the address (query and hash kept) and stores the choice; the confirm while work is unsaved |
| `views/main/Sidebar.test.tsx` | The open chain follows the route; `aria-current`; one folder open; nesting; the Blog's destination folders (a link and a chevron), data labels in Hebrew and marked English, the draft chip; axe |
| `views/main/sidebarCollapse.test.tsx` + `sidebarState.test.ts` | The rail of icons and its folder menus; the collapse toggle and its stored choice; a screen that asks for the rail; Settings in the header |
| `views/main/Layout.test.tsx` | Landmarks, page title and `main`'s name, one `h1`, focus on navigation, skip link, colour toggle, not-found, the drawer under the breakpoint, the home cards, whole-page axe |
| `views/main/FullPageLayout.test.tsx` | The layout with no sidebar, rendered directly with the sign-in template under it (no shipped route uses it): its header (brand, language, light/dark; no sidebar, no Settings), the title in both languages, one `h1`, the focus moved when a link brings the reader to it and back (not on a first load), the skip link, whole-page axe |
| `views/templates/**/*.test.tsx`, `lib/credentials.test.ts`, `lib/checkout.test.ts`, `lib/employees.test.ts` | The templates: reached from the sidebar, signing in and up (the checks, busy, the snackbar), the reset dialog opened with the typed address, a provider; the checkout's steps (checks, focus, back, bank transfer, the review, the thank-you, the unsaved-work guard); the marketing page's sections, nav anchors, hero email, plans, testimonials and one-open FAQ; the dashboard in the shell (its figures, the sortable pages table, countries in each language); the employees' CRUD (`employees/employees.test.tsx`: loading, search, sort, delete asked first, a record's page and a missing id, add and edit with their checks and outcomes, the unsaved-work guard; the client reset before each); the skills marketplace (`skills-marketplace/`: its sidebar sub-folder, the front page, search into Browse, the filter in the address and the empty state, a listing's install command per client and tabs, moving between listings, a missing id, the product page, Hebrew; the catalog's filter and install commands in `marketplaceData.test.ts`; the skill's page in `skillPage.test.tsx`: its sections, command and `SKILL.md`, the terminal paused by its button and paused on the finished session under reduced motion, Hebrew; `skillDemo.test.ts`: the scripted session through conversationjs's player — the request typed, the skill loaded before the edit, the tests passing before and after, the end); the product pages (`product-page/productPage.test.tsx`: the sidebar sub-folder, each page's `h1` and sections, the scanner's address check, busy and focus, the step states, the library's topic chips and search, Hebrew; `agentSession.test.ts`: the replayed session at each moment — typing, the spinner's glyphs and counter, streaming, a tool blinking then done, the end and the loop; `agentTerminal.test.tsx`: the agent page, pause, the hidden transcript, paused under reduced motion); the library pages (`libraries/libraries.test.tsx`: the sidebar sub-folder of ten, every library's title, `h1`, sections in order and closing install, the install tabs, the GitHub snackbar, benchmark tabs and the table, each live demo, a missing id, Hebrew; `libraryData.test.ts`: the data against the index, the closing section, ids, Hebrew for every word, benchmarks, every section kind used); the Templates index and lobbies (`catalog/templatesIndex.test.tsx`: the folder's own page, a card per section with its links, pages and tags, every target a route, the trail's steps, the libraries' and product pages' lobbies, the way back through the trail to the card opened on each lobby, Hebrew, axe); the startup sites (`startups/startups.test.tsx`: the sidebar sub-folder of ten and the gallery's entry, the gallery's cards — each named, linked, with what it is, what it follows and its pages, axe — the way back to the card opened by "All startups" and by the history's Back, every page of every site — its title, one `h1`, its sections' `h2`s in order, its bar's links — moving between a site's pages with the focus on the new `h1`, a call's snackbar, the monthly / yearly prices and the usage calculator, the newsletter's address check, a missing startup and a missing page, Hebrew; `startupData.test.ts`: the data against the index, home first and page ids, section ids, Hebrew for every word, dates, a look per site, every layout and section kind used); the AI chat apps (`ai-chat/aiChat.test.tsx`: the sidebar sub-folder of ten, the lobby's cards and the way back to the card opened by the trail and by Back, every screen of every app — its title, one `h1`, its `h2`s in order — and a conversation of each, a chat started from a starting point (the address, the answer, the focus left in the composer, the polite status), an answer stopped mid-stream, drafts, votes, copy and an edited message, the model picker, a mode and an attached file, the piece of work beside the chat and the share dialog, the sidebar's search, rename, pin, archive, delete and restore, settings acting at once, a library's filter, search and add, Explore's filter and a chat greeting as an assistant, monthly / yearly plans, the arena's vote and reveal and its leaderboard's filter, the desk's panes, permission and filter, the support widget, a front page's prompt box, the drawer under the breakpoint, misses, Hebrew, axe; `chatData.test.ts`: the data against the index, ids, Hebrew for every word, icons, citations within the sources, a look per app and every look, screen kind, setting and front-page section used; `chatStream.test.ts`: the timeline at each moment; `chatStore.test.ts`: what the store keeps and `answerFor`); Hebrew, axe; what the credential and checkout checks take and refuse, totals and money in each language |
| `views/items/items.test.tsx` | The examples: list links and localized dates, a record's page title and missing id, the back link, the form's validation and its unsaved-work guard with the language switch, About as one row; axe on each |
| `lib/articleFrontmatter.test.ts` | The Blog's frontmatter: splitting and joining a file, each key's rule, text vs structural keys, `#` headings, the files held together (translations, folders, redirects); `localizedText` |
| `views/blog/*.test.ts(x)` | The Blog (`blog.md` §7): the manifest plugin on a temp folder, the shipped registry, the list's rows, `blogPageMeta`, the screens (list, cards, article, sections, image, diagram, Hebrew and the English fallback, the route and the sidebar), and `blogPages.test.tsx` — whole pages in both languages: one `h1`, no skipped heading level, axe page rules |
| `lib/siteOperator.test.ts`, `views/legal/*.test.ts(x)` | The optional legal pages (`legal-pages.md` §4): on / off / half configured, the plugin's fill, the documents held to the code (every stored key named), the pages in both languages through the shell, the About and footer links, and a build without them (mocked `legalPages.ts`) |
| `mdxEditor/*.test.ts(x)`, `views/blog/mdxEditorComponents.test.ts` | The optional MDX editor (`mdx-editor.md` §5): its storage handler on real temp folders (path guard, symlinks, origins, the body cap, behind `node:http`), the compiler step, scroll sync, the metadata edits, deletion plans, the component forms and registry, the lobby and the editor (`fetch` standing in for the storage); `routes.test.tsx` loads the routes with `VITE_MDX_EDITOR` stubbed on and off |
| `views/settings/AppearanceTab.test.tsx` | Redirects to the tab, theme radios (apply, store, reopen), colour mode incl. system, axe |
| `design-system/**/<Name>.test.tsx` | Each of the 131 components (103 base, 28 patterns): its roles and names, keyboard, every variation's prop, its ids, axe — the bulk of the suite |
| `design-system/components/conventions.test.ts`, `patterns/conventions.test.ts` | The house rules over the source, per component (`src/test/tierConventions.ts`, see `design-system.md` §3) — most of the `unit` group's ~1,500 tests |
| `design-system/components/a11y.test.tsx` | The accessibility contract: required names (`@ts-expect-error` cases), announcements, keyboard |
| `design-system/gallery/DesignGallery.test.tsx`, `discover.test.ts` | The gallery: discovery and grouping, the menu tree, landing on the first page, the theme / scheme / direction switches |
| `blocks/auth/**/<Name>.test.tsx` | The `auth` blocks: the sign-in and sign-up forms' fields and their checks (focus, as-typed after the first press), the host's refusal, the optional parts, busy, Hebrew; the provider buttons; the `commerce` blocks (the summary's lines and total in each language, the address's autofill tokens and marks, the card's grouping, codes and checks, the bank transfer); the `marketing` pricing card (its article, price forms, recommended mark, link); the `people` employee form (its fields, checks and focus, busy, Hebrew); the reset dialog's button held until an address, refilled on each opening; axe |
| `blocks/conventions.test.ts`, `families.test.ts`, `boundary.test.ts` | The blocks' house rules (`tierConventions.ts`, fixtures, a row in `blocks.md`); the families registry against its folders (always runs, so the tier passes with no block); no screen, router, API or data import and none of the MUI atoms the design system wraps |
| `design-system/themes/codegen.test.ts`, `bootstrap.test.ts`, `themeBootstrapScript.test.ts` | The theme generator: every theme's file loads back deep-equal and compiles (`test/themeSource.ts`); `yarn theme:bootstrap`'s files over the real registry and catalogs, its refusals, and the script run for real on a temporary copy (`--root`) |
| `views/dev/themeEditor/*.test.ts(x)` | The theme editor: every token of every theme has one field; the draft and its file; the route under both languages, live contrast (badges, captions, go to a failure), the downloaded file loading back as the edited theme, undo/reset, the preview's scheme/direction/charts, the unsaved-work guard, axe |
| `views/dev/design/DesignMain.test.tsx` | The gallery's route: Base, Patterns, then Blocks (hidden while no block has a gallery); a section's and a family's link land on a page; the Blocks tier holds every block's gallery and nothing else |

## 5. Writing a test

- Query by **role and accessible name** (`getByRole("link", { name: "About" })`), as a screen reader would; use
  `getByTestId` only for what has no role (a preview, a container). Names are the English catalog's strings; a
  Hebrew test switches language first and uses Hebrew names.
- Interact with `userEvent.setup()`, not `fireEvent`.
- A new screen gets at least: it renders under its route with its `h1` and page title, its main interaction, and
  `expectNoAxeViolations` over it. Add a Hebrew case when it has its own layout (anything not mirrored by the shell).
- Mock data at the module boundary, not `fetch`: today `data/sampleItems.ts`, later the client in `src/api/`
  (`vi.mock("../../api/items")`); screens never call `fetch` directly, so the module is the seam.
- **jsdom can't check visuals**: no layout, no painting, and MUI's colours and fonts are CSS variables jsdom does not
  resolve (`getComputedStyle` returns `var(...)` or the user-agent default). Colours are covered by `contrast.test.ts`;
  layout, RTL mirroring and fonts are checked in a real browser (`CLAUDE.md`, "Verifying in a browser").
- A contrast failure is fixed in the theme's tokens with the smallest change, never by loosening the check.
