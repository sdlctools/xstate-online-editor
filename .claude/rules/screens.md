---
paths:
  - "src/views/**"
  - "src/data/**"
---

# Writing a screen

Loaded when you work anywhere in `src/views/`. Adding the route and the sidebar entry is in
`shell-and-navigation.md` §5; this file is the screen itself.

## 1. Shape

- **Build from the design system** (`design-system.md` §1, `docs/design/README.md`, the gallery at `/dev/design`):
  a list is `DataTable`, a confirm is `ConfirmDialog`, an empty list is `EmptyState`, a missing record `MissState`,
  a field is `TextInputField` / `SelectField` / …, an outcome `useSnackbar()`. Write a new component only when none
  fits, and then in the design system with its gallery (`docs/design/adding-a-component.md`).

- One file per routed screen, `src/views/<module>/<Name>Main.tsx`, default export. Pieces only that screen uses sit
  beside it in the same folder; pieces two modules share go to `views/shared/`, and domain-free ones to
  `design-system/components/` (`design-system.md`).
- Start with `<ScreenHeader title={t("pages.<name>")} subtitle=... actions=... />`. It renders the page's visible
  `h1` and tells the shell to drop its hidden one. A screen without a visible title renders nothing and the shell's
  hidden `h1` stays.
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

## 4. The examples

`views/items/` over `data/sampleItems.ts` shows each pattern once; copy from it, then delete it
(`CLAUDE.md`, "Starting a new app"):

| Screen | Route | Shows |
| --- | --- | --- |
| `ItemsMain.tsx` | `/items` | A list: `ScreenHeader` with an action, a table whose names link to each record's page, a status as a palette-coloured chip, dates through `Intl.DateTimeFormat(i18n.language)` (`itemFormat.tsx`) |
| `ItemMain.tsx` | `/items/:itemId` | A record's page: `usePageTitle(item?.name)` above the early return, a missing id handled in the screen, a back button whose arrow flips in RTL, data shown with `dir="auto"` |
| `NewItemMain.tsx` | `/items/new` | A form: `useUnsavedWorkGuard(dirty)`, fields with `slotProps.htmlInput.dir: "auto"`, submit disabled until valid, a success `Alert` |
| `about/AboutMain.tsx` | `/about` | A single-entry folder's screen; a list labelled by its heading |

**The templates** (`views/templates/`, the sidebar's *Templates* folder) are whole pages to start from, after MUI's
templates (mui.com → Material UI → Templates) but built from this design system and the template blocks — the
pages in the shell, its sidebar scoped to the Templates folder (wide, every folder open). They send nothing: each action shows a snackbar saying what a real app would do, and
the file's comment says what to wire instead.

| Screen | Route | Shows |
| --- | --- | --- |
| `templates/SignInMain.tsx` | `/templates/sign-in` | A centred card with its own `h1` (`AuthCard`, `useOwnPageHeading`), `SignInForm` (checks on submit, the first bad field focused, a busy state), providers, `ResetPasswordDialog` opened with the address typed so far, outcomes by `useSnackbar()` |
| `templates/SignUpMain.tsx` | `/templates/sign-up` | The same card with `SignUpForm` (a name in any script, a new password with its rule shown); the two pages link to each other |
| `templates/SignInSideMain.tsx` | `/templates/sign-in-side` | The sign-in card (`SignInCard`, shared with `SignInMain`) beside a named `section` of selling points (`IconList` with descriptions): two columns from `md` with the points at the start side, one column under it; the card first in the source, so the form is reached first |

| `templates/CheckoutMain.tsx` | `/templates/checkout` | A form of three steps (`FormSteps`; `AddressFields`, `PaymentFields`, a review), each checked before the next with the focus on the first wrong field, the focus on each new step's `h2`; the order's summary (`OrderSummary`) in an `aside`; `useUnsavedWorkGuard` while half filled; a thank-you with an order number; products' names as data in both languages (`checkoutData.ts`, `localizedText`) |

| `templates/MarketingMain.tsx` | `/templates/marketing` | A landing page: its own `nav` of in-page links (`#features`…) and the sign-in / sign-up links, the hero with the `h1` and an email field, then sections each named by its `h2` (`marketing/MarketingSection`): features (`IconCard`), highlights (`IconList` on a sunken band), testimonials (`figure` / `blockquote`, names as data), pricing (`PricingCard`; a plan's lines one catalog string split on `\|`), questions (`ExpandableRow`, one open at a time) |

| `templates/DashboardMain.tsx` | `/templates/dashboard` | In the shell: `StatTile`s with change and sparkline, `SeriesChart` and `StackedChart` in `Panel`s, a sortable `LocalDataTable` (paths `dir="ltr"` row headers, a `StateBadge` per row), `ShareBars` of countries named by `Intl.DisplayNames`; every figure through `Intl` in the reader's language (`dashboardData.ts`: fixed sample figures) |

| `templates/employees/` | `/templates/employees`, `…/new`, `…/:employeeId`, `…/:employeeId/edit` | CRUD in the shell over a pretend async client (`employeesClient.ts`, the shape of `src/api/`, §5): a list with search, refresh and a sortable `LocalDataTable` (names link to each page; Edit and Delete per row, Delete asked first); a record's page (`usePageTitle`, a loading state, `MissState` for an unknown id); one screen adds and edits with the `people` block's `EmployeeForm`, guarding unsaved work; every outcome a snackbar |

| `templates/skills-marketplace/` | `/templates/skills-marketplace`, `…/browse`, `…/plugins/:listingId`, `…/product`, `…/skill` | A storefront in its own sidebar sub-folder (`navFolders` `children`), each page under its own bar (`MarketplaceParts`): a front page (hero search into Browse, figures as a `dl`, cards, `IconCard` shelves that link to a filtered Browse, ranked `ol` rows); Browse with **the filter in the address** (`useSearchParams`, replace), checkboxes in `fieldset`s, `SelectField`, `SwitchField`, `SegmentedToggle` sort, `EmptyState`; a listing's page (`usePageTitle`, keyed on its id, `Breadcrumbs`, `PanelTabs` + `tabPanelProps`, `CopyField` per client, `KeyValueList`, `MissState`); a plugin's own product page (`CodeBlock` terminal, `IconCard`s, numbered steps, one-open FAQ); a skill's own page after it (`SkillMain`: the same hero, its picture a Claude Code session in which the skill loads and its recipe plays out — `SkillDemoTerminal`, conversationjs's `TranscriptPlayer` loaded with `lazy` so the library stays out of the entry chunk, its `--cvj-*` colours from the palette through `paletteVar`, the session a script in `skillDemo.ts` beside the skill's `SKILL.md`, shown in a `CodeBlock`). Listings are data in both languages (`marketplaceData.ts`); Latin names inside Hebrew are isolated (`<bdi>`, `isolate`). Its `README.md` lists the sites it follows |

| `templates/product-page/` | `/templates/product-page/scanner`, `…/service`, `…/service-agent`, `…/guide` | A digital product's own site, each opening with a **split hero** (`SplitHero`: the `h1`, words and actions on the start side, a picture on the end side, words first under `md`), in its own sidebar sub-folder: a utility (a checked address field and a pretend scan that moves the focus to the report, a `ScoreGauge` named as one image, `ShareBars` in a `Panel`, numbered cards, a list of scans), a microservice (`ServicePage`, shared by two screens that differ only in the picture: `StepCode`, code left to right with a `StateBadge` per step, or `AgentTerminal`, a Claude Code session replayed as text from a pure timeline `agentSession.ts`, pausable, paused under reduced motion, its moving text `aria-hidden` and the whole session a hidden list; `FeatureRow`s alternating sides; `CodeBlock` quick start), a learning product (a band, `FigureList` as a `dl`, the product in an `AppWindow` with a `FlowDiagram` mirrored under RTL, toggle chips with `aria-pressed`, a library with `EmptyState`). Pictures are drawn in the theme's colours (`Illustrations.tsx`: `paletteVar`, `seriesColor`). Its `README.md` lists the sites it follows |

| `templates/libraries/` | `/templates/libraries/:libraryId` (ten ids) | A JavaScript library's landing page, ten made-up ones on **one lazy route drawn from data** (`data/<id>.ts`: words as `{ en, he }`, code and names as written; `libraryIndex.ts` the names the sidebar reads, so the entry chunk holds only those), in their own sidebar sub-folder with **data labels** (`navItems` `label`). A bar (mark, version, the sections it names, GitHub with stars, "Get started" to the closing install); a hero in one of three layouts (`centered`; `split` through the product pages' `SplitHero`, its picture code, a terminal, a live demo or a benchmark; `docs` with a badge row as a `dl`); **install tabs per package manager or system** (`PanelTabs` + `tabPanelProps` over a `CopyField`); then 20 section kinds (`LibrarySection`): `IconCard` grids, code beside words (`FeatureRow`, alternating across the page), logos, figures (`FigureList`), benchmarks as labelled bar lists in tabs, before and after, a `ProseTable` with ✓ / — named in words, numbered steps, quotes as `figure`, sponsor tiers, one-open FAQ, releases as a timeline `ol`, sizes and requirements (`KeyValueList`), ecosystem, an agent prompt to copy, command tabs with what each replaces, a roadmap `LinearProgress`, live demos (real toasts through `useSnackbar`; a query cache with a polite live region; code beside the fields it renders); `usePageTitle(name)`, `MissState` for an unknown id. Its `README.md` lists the 21 sites it follows |

| `templates/startups/` | `/templates/startups` (the gallery), `/templates/startups/:startupId/:pageId?` (ten ids, two to four pages each) | **A gallery** (`StartupsGalleryMain` in the shared `catalog/TemplateLobby`, its loader all ten sites): a card per site, its home in miniature in its own look (`StartupPreview`), what it follows (`Intl.ListFormat` parts, each name in `<bdi>`), its pages as links; the trail above every site leads back to it; a site opened by a link starts at its top. Each site: A startup's **mini-site**, ten made-up cloud and AI startups on **one lazy route drawn from data** (`data/<id>.ts`, `{ en, he }` words, each site its own chunk brought by the route's `loader` — `data/load.ts`, read with `useLoaderData`; `startupIndex.ts` the names the sidebar reads), in their own sidebar sub-folder with data labels. Each site has **its own look** (`Look`): all the theme's — the whole site, or one band, in the theme's **dark scheme on a subtree** (`data-mui-color-scheme="dark"`, the selector the theme is built with: not a second theme), a serif or mono headline face, a backdrop drawn from the palette (grid, dots, glow, wash, beams, sky), corners, a bar or a floating pill, primary or ink buttons, the accent a series slot (large text and decoration only) set as colour, italic, outline, marker or dimmed, a window frame. Its bar links the site's pages (`aria-current`), and moving between them focuses the new `h1` (`tabIndex -1`) since the route's title key, and so the shell's screen id, stays the same. Seven hero layouts (`StartupHero`), 18 drawn product pictures (`StartupPictures`: issues, a trace waterfall and a chart under `ForceLTR`, an email log, a table, an agent chat, flags, a pipeline with `StateBadge`s, a sign-in card…), 32 section kinds (`StartupSection`): bento, feature rows and tabs (`PanelTabs`), `PricingCard`s with a monthly / yearly `SegmentedToggle`, a usage calculator (`SliderField`s, a polite live total), a grouped comparison `ProseTable`, a changelog `ol`, customers, values as messages, jobs, security, articles, an email capture (`TextInputField`, checked, a snackbar), an agent prompt (`CopyField`)…; `usePageTitle("<page> · <name>")`, `MissState` for an unknown startup or page. Its `README.md` is the research: the 24 sites browsed and what each startup takes |

| `templates/ai-chat/` | `/templates/ai-chat` (the lobby), `/templates/ai-chat/:appId/:screenId?/:itemId?` (ten ids; a chat at `…/c/<id>`) | **A lobby** (`AiChatLobbyMain` in the shared `TemplateLobby`, its loader all ten apps): a card per app, its first screen in miniature in its own look (`ChatPreview`), what it follows, its screens and a conversation as links. Each app: **a working AI chat app**, ten made-up ones on **one lazy route drawn from data** (`data/<id>.ts`, `{ en, he }` words, answers Markdown in each language, each app its own chunk brought by the route's `loader`; `chatIndex.ts` the names the sidebar reads), with **its own look** (`Look`: scheme — the theme's dark scheme on a subtree —, face, accent slot faded by `color-mix`, corners, a sidebar of chats, a rail or a top bar, turns plain, in bubbles, in rows or as questions, a pill, box or bar composer, the empty state, density). Inside a window of its own height (`ChatFrame`; a `NavDrawer` under the breakpoint): a new chat (the greeting its `h1`, starting points, the model picker as an `AnchoredMenu`, modes with `aria-pressed`, files to attach) and a conversation (`h1` its name, an `h2` per turn; an answer **streams** from a pure timeline `chatStream.ts` — waiting, thinking, steps, words cut at word ends — with Stop, frozen where stopped, whole under reduced motion, a polite status at its start and end, not per word; reasoning and steps folded, sources, a piece of work opening beside it (`CodeBlock` or `MarkdownText`, copy, `downloadTextFile`), follow-ups, copy, votes, try again and ‹ 2 / 3 › drafts, Edit on the reader's turn; Share in a `BaseDialog` with a `CopyField`); the chats searched, pinned, renamed (`FormDialog`), archived, deleted (`ConfirmDialog`), kept per app in memory (`chatStore.ts`, `useSyncExternalStore`); and screens by kind: a library (filter chips, `SearchField`, add by dialog), Explore (categories, featured, a chat that greets as the chosen assistant, `?with=`), settings (`PanelTabs`, `SettingsSection`s of switches, selects, words, memories to forget, archived chats, a delete asked first), plans (`PricingCard`s, monthly / yearly), a shared chat, an arena (vote, then the names; a `LocalDataTable` leaderboard), a desk of agent panes (each a terminal with its own composer, a permission to answer, a filter by state), a help page with a support widget, a front page whose prompt box starts a chat. Moving inside an app focuses the new `h1` (or the composer, from a new chat into its conversation); `MissState` for an unknown app, screen or chat. Its `README.md` is the research: 23 products and agentvera.dev |

| `templates/catalog/` | `/templates` (the index), and the frame of every template detail page in the shell | **The Templates index** (`TemplatesMain`): a card per section from `templateCatalog.ts` (its name, what it shows, where it goes, its pages, its wireframe `TemplateThumb`), in **the shared lobby** (`TemplateLobby`: `article`s named by their `h2`, the name a link stretched over the card, pages as links above it; the way back puts the lobby where it was scrolled and the focus on the card opened — `lobbyReturn.ts`), which every section's lobby uses too (`/templates/product-page`, `/templates/libraries` with `LibraryPreview`, `/templates/startups`, `/templates/ai-chat`). **`TemplateFrame`**, a pathless layout route inside the shell (its handle scopes the sidebar to Templates), draws the trail above every template (`templateTrail`: the index, then a section's lobby) — the templates' own chrome, which an app built from one drops. The shell also floats **`TemplateNavigator`** there (a pill at the page's foot): the previous/next template in the page's folder (`templateNavigator.ts`, the sidebar's order; clicks and the arrow keys, which typing owns) |

`templateShared.tsx` is what they share: the sign-in pages' providers and `useTemplateRequest()` (a pretend request:
busy, then the template's own outcome) — what a real screen replaces with the app's client.

## 5. Data from a server

The examples read a module (`data/sampleItems.ts`); a real app swaps it for a client. Keep that shape:
- Put the client in `src/api/` (base URL from `import.meta.env.VITE_API_BASE_URL`, declared in `src/globals.d.ts`
  and documented in the README), with typed functions per resource. Screens call those functions, never `fetch`
  with a hand-written URL, so a test mocks the module (`testing.md`).
- Take the types from the server's schema (OpenAPI, if it has one) rather than guessing field names.
- Show loading, empty and error states. Work the server does in the background changes status on its own: refresh or
  poll rather than assuming a request finishes it.
- Server error messages are usually English: show them as data (`dir="auto"`), next to a translated explanation.
