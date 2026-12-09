# Settle's app

**This is Settle's web app** (`app/` in the Settle repo): the react-mui-app-boilerplate-2026 boilerplate described
below, **minus its templates** (ignore what this file and the rules still say of `views/templates/`), **plus a
Machines folder** — `views/machines/`:
- `/machines`, the Machines page (also the sidebar's *Machines* folder, a destination with an entry per machine,
  titled by its data): a card per machine with its counts.
- `/machines/:machineId`, the **simulator** ported from the repo's old `sim/` (which stays until this covers it):
  the cases with their agreement with jq, the facts as true / false / unknown switches, the layered (ELK, the
  default) and ring diagrams, the decision line, a trace player and the move log. The machine is the generated XState
  config run by an actor; decisions come from the repo's own `engine/evaluator.mjs`, imported (not copied) by
  `views/machines/engine.ts` (types: `engine/evaluator.d.mts`; `vite.config.ts` allows the folder above the app).
- **Machine data is generated, not committed**: `yarn machines` (`scripts/build-machines.mjs`) reads every
  `../machines/*/machine.json` (rules, cases, traces; the config from `engine/gen-xstate.mjs`) into
  `src/views/machines/generated/` (`index.json` + `<id>.json`, git-ignored). `dev`, `mdx-editor`, `build` and every
  `test*` script run it first; `machineData.ts` reads it through `import.meta.glob` (the index eager, each machine
  a lazy chunk).
- The dev server is **`http://127.0.0.1:8891`** (`strictPort`; 8890 is the old `sim/`).

## The boilerplate it started from

A boilerplate for a Vite + React 19 + TypeScript app on MUI 9, react-router 8 and i18next. Clone it to start a new
app: the shell, the themes, two languages (one right-to-left), the accessibility baseline, the tests and these Claude
docs are in place, a library of components comes with a live gallery, and a few example screens show the patterns a
real screen needs.

The shell was ported from `~/projects/chess-app/chessapp-analyze-v1` (on the author's machine) and first used in
`talking-frontend`; the design system and its gallery come from the same reference. The apps since cloned from this
boilerplate grew it further, and their generic parts were collected back here (2026-11): talking-head-web,
controlfreak, jira-sdlc-web and sublimationapp-front-v5 (`design-system.md` §5 lists where each part came from). When
an app has something this boilerplate lacks, port it from there rather than writing a new one.

What ships:
- **Shell:** a header (brand; at its end language, light/dark, settings), a sidebar of folders that follows the
  route (a drawer on narrow windows; collapsible to a rail of icons, by its last row or by a screen that asks:
  `handle.sidebar`), the body, and a footer that is off here (`SHELL_OPTIONS.footer` in
  `src/views/main/shellOptions.ts` turns it on, the app's version at its end); page titles, one `h1`, focus on navigation, a skip link.
  Beside it, a **layout with no sidebar** (`views/main/FullPageLayout.tsx`: brand, language, light/dark, the page
  centred) for an app's own sign-in pages and the like — no shipped route uses it today (the templates are in the
  shell) — with the same title, `h1`, focus and skip link (`views/main/shellPage.tsx`).
- **Languages:** English and Hebrew, the language in the URL (`/he/...`), right-to-left mirroring.
- **Themes:** default, high contrast and console, each light and dark, picked in Settings → Appearance and checked for
  WCAG AA contrast by a test. A new one is `yarn theme:bootstrap <id>` (its file, registry entry and both catalog
  names), tuned in the **theme editor** (`/dev/theme-editor`, dev-only, the *Development* folder: every token against a
  live preview and the contrast report; it saves the theme's file by download, from the same generator).
- **Design system** (`src/design-system/`, [`docs/design/README.md`](docs/design/README.md)): 103 base components in
  15 sections (dialogs, tables, forms, autocompletes, feedback, states, toolbars, navigation, tabs, menus, lists, cards,
  surfaces, charts, content) and 28 patterns in 10 (tables — `DataTable`, `LocalDataTable`, the competition tables;
  trees; forms; folders; layout — split panes, an inspector; toolbars; cards; content — Markdown, mermaid, "On this
  page"; timelines; graphs), each with its tests, gallery demos and doc.
  The **gallery** (`/dev/design`, dev-only, the sidebar's *Development* folder) shows every variation under any theme,
  scheme and direction. Every theme carries eight chart **series colours** (`palette.series`, 3:1 on every surface).
- **Blocks tier** (`src/blocks/`, [`docs/design/blocks.md`](docs/design/blocks.md)): the app's own domain-aware
  components — a families registry, the house-rules and boundary tests, and a Blocks tier in the gallery. It ships
  the `auth` family the templates are built from (`auth`: `SignInForm`, `SignUpForm`, `ProviderButtons`, `ResetPasswordDialog`; `commerce`: `OrderSummary`,
  `AddressFields`, `PaymentFields`; `marketing`: `PricingCard`; `people`: `EmployeeForm`) and an empty placeholder,
  `general`.
- **Blog** (`views/blog/`, [`blog.md`](.claude/rules/blog.md)): articles as MDX files in `views/blog/articles/`,
  in folders, English and Hebrew; frontmatter checked at build (a bad file fails it, named), metadata eager and each
  body its own chunk, drafts in `yarn dev` only (`yarn check:blog-build` proves it on `dist/`). One route,
  `/blog/*`; the sidebar's Blog folder, its index pages (a list or cards) and each article's page (sections drawer,
  mermaid, images) are read off the files. Ported from the sublimation and chess apps.
- **Legal pages, optional** (`views/legal/`, [`legal-pages.md`](.claude/rules/legal-pages.md)): a Privacy Policy and a
  Cookies Notice (`/privacy`, `/cookies`, both languages; template texts with `EDIT` comments), only when
  `SITE_PRIVACY_EMAIL` is set (`.env.local`, `.env.example`) — then filled in at build and linked from About and the
  footer; unset, no route, chunk or link.
- **SEO head and static pages** ([`static-pages.md`](.claude/rules/static-pages.md)): every page renders its
  description, Open Graph / Twitter tags and share image (`views/main/DocumentHead.tsx`; a route's `handle.meta`, the
  Blog's from its frontmatter), plus canonical, `hreflang` and absolute image URLs when `VITE_SITE_URL` is set.
  **Off by default**, `yarn build:static` also writes each page of `src/staticPages.ts` (home, About, the Blog) in
  both languages as static HTML, with `sitemap.xml` / `robots.txt` and GitHub Pages / Azure SWA bits
  (`DEPLOY_TARGET`, `BASE_PATH`); the app replaces that HTML when it loads.
- **MDX editor** (optional, dev-only — [`mdx-editor.md`](.claude/rules/mdx-editor.md)): `yarn mdx-editor` adds
  *Development → Articles (MDX editor)*: the articles on disk as a tree, an article's MDX beside its live preview
  (scroll sync, line/column errors, frontmatter as a form), components and images inserted by form, Save / Save as /
  Delete through the dev server itself (`plugins/mdxEditorStorage.ts`, `/__mdx-editor/`, loopback and same-origin
  only). Never in plain `yarn dev` or a build. Ported from the chess app.
- **Example screens** (`views/items/`, over `data/sampleItems.ts`): a list with links, a record's own page that adds
  its name to the page title, a form that guards unsaved work. Plus Home (a card per sidebar section), About (a
  single-entry folder), Settings → Appearance and a not-found page.
- **Templates** (`views/templates/`, the sidebar's *Templates* folder): whole pages to start from, after MUI's
  templates but built from this design system and its blocks — all of them in the shell, beside that sidebar.
  The folder is a page of its own, **the Templates index** (`/templates`, in the shell
  with a sidebar holding only the Templates folder's contents, wide, every folder open),
  `views/templates/catalog/`: a card per section from `templateCatalog.ts`, its page as a wireframe); a section of
  several examples has **a lobby** of cards in miniature (`TemplateLobby`: Product pages, Libraries, Startups), and
  every template on its own page sits under **a trail** back to the index and its lobby (`TemplateFrame`, a layout
  route), coming back to the card it was opened from. Nothing they do is
  sent anywhere; a snackbar says what a real app would do. So far: **Sign in** (`/templates/sign-in`), **Sign up**
  (`/templates/sign-up`), linked to each other, **Sign in, two columns** (`/templates/sign-in-side`), **Checkout**
  (`/templates/checkout`: address, payment, review beside the order's summary) , a **Marketing page**
  (`/templates/marketing`: hero, features, highlights, testimonials, pricing, FAQ) , a **Dashboard**
  (`/templates/dashboard`, in the shell: figures, charts, a pages table, users by country), **Employees (CRUD)**
  (`/templates/employees`, in the shell: a list, each record's page, add / edit / delete over a pretend client) and a
  **Skills marketplace** (`/templates/skills-marketplace/*`, its own sub-folder *Templates → Skills marketplace*: a
  front page, Browse with the filter in the address, a listing's page, a plugin's own product page, and a skill's own
  page whose hero replays a Claude Code session with the skill at work in conversationjs's terminal — vendored in
  `vendor/conversationjs/`, it isn't on npm yet; the sites it follows are in
  `views/templates/skills-marketplace/README.md`) and **Product pages** (`/templates/product-page/*`, the
  sub-folder *Templates → Product pages*: a digital product's site with a split hero, words beside a picture — a
  utility, a microservice (also with a Claude Code session replayed as text in its hero), a learning product; sources
  in `views/templates/product-page/README.md`) and **Libraries** (`/templates/libraries/:libraryId`, the sub-folder
  *Templates → Libraries*: ten made-up JavaScript libraries' landing pages on one route, each after a real library's
  site — install tabs, benchmarks, before and after, live demos, a prompt for agents; drawn from data in
  `views/templates/libraries/data/`; the 21 sites it follows are in `views/templates/libraries/README.md`) and
  **Startups** (`/templates/startups/:startupId/:pageId?`, the sub-folder *Templates → Startups*, a gallery of them all
  at `/templates/startups` — each card the site in miniature, Back returning to it: ten made-up cloud
  and AI startups' mini-sites — a home page and two to four inner pages each, Pricing, Changelog, Customers, About,
  Docs… — each with a look of its own from the theme (dark or light, serif, mono, backdrops, a window frame) after
  one to three real sites; drawn from data in `views/templates/startups/data/`; the research — 24 sites browsed,
  what each has, what each startup takes — is `views/templates/startups/README.md`) and **AI chat apps**
  (`/templates/ai-chat/:appId/:screenId?/:itemId?`, the sub-folder *Templates → AI chat apps*, a lobby of them all at
  `/templates/ai-chat`: ten made-up AI chat apps, each a small working app after one to three real ones — a chat whose
  answers stream in (reasoning, steps, sources, a piece of work beside it) and can be stopped, regenerated and edited,
  a sidebar of chats to search, pin, rename, archive and delete, models and modes, and screens of its own: a library,
  Explore, settings, plans, a shared chat, an arena, a support widget on a help page, a front page, a desk of coding
  agents after agentvera.dev; each with its own look from the theme; drawn from data in `views/templates/ai-chat/data/`;
  the research — 23 products and agentvera.dev — is `views/templates/ai-chat/README.md`).

## Starting a new app from this boilerplate

1. Copy the files (not `.git`): `git archive HEAD | tar -x -C <new-folder>`, or clone and drop `.git`. Then `yarn`.
2. Rename: `name` in `package.json`; `app.brandText` and `app.description` in **both** `src/locales/en.ts` and
   `he.ts`; `<title>` in `index.html`; the favicon in `public/`; the logo icon in `views/main/BrandLink.tsx`
   (`AppsRoundedIcon`); the share image `src/assets/share/default.png` (1200 × 630) and `app.shareImageAlt`.
3. Rename the `localStorage` keys so two apps on one origin don't share preferences: `LANGUAGE_STORAGE_KEY`
   (`app.language`, `src/i18n.ts`), `THEME_STORAGE_KEY` (`app.theme`, `src/theme/themeChoice.ts`) and
   `SIDEBAR_STORAGE_KEY` (`app.sidebar`, `src/views/main/sidebarState.ts`), and the Blog's `VIEW_KEY`
   (`app.blog.view`, `src/views/blog/BlogIndex.tsx`) — and in the legal pages' texts, which name them
   (`legal-pages.md` §3). If the app wants the footer, set
   `SHELL_OPTIONS.footer` to `true` (`src/views/main/shellOptions.ts`).
4. Replace the examples: delete `src/views/items/`, `src/data/sampleItems.ts`, their routes in `src/routes.tsx`,
   their entries in `navItems()`/`navFolders()`, and the `items`/`nav.items`/`nav.newItem`/`pages.item*` keys in both
   catalogs; then the About screen if it isn't wanted. Add real screens (`shell-and-navigation.md` §5).
   **The templates**: copy what the app wants into its own screens, then delete `src/views/templates/`; its routes
   in `src/routes.tsx` (all of them among the shells' children; `FullPageLayout` itself has no route — keep the
   layout if a page of the app needs it, its test renders it directly); its
   `navItems()`/`navFolders()` entries; the `TemplateFrame` layout route around them; and the `templates` (with its
   `catalog`, `productLobby` and `libraries.lobby`), `pages.templates`, `pages.libraries`, `pages.productPages`,
   `nav.folders.templates`, `nav.signIn`, `nav.signUp`,
   `nav.signInSide`, `nav.checkout`, `nav.marketing`, `nav.dashboard`, `nav.employees` and matching `pages.*` keys
   (`pages.employee`, `pages.newEmployee`, `pages.editEmployee` too), and the marketplace's `nav.folders.skillsMarketplace`,
   `nav.skills*` and `pages.skills*` (then drop their four entries from `identicalOnPurpose` in `locales.test.ts`, and the
   `@conversationjs/*` dependencies, their `resolutions` entry and `vendor/` from `package.json` and the repo), and the
   product pages' `nav.folders.productPage`, `nav.product*` and `pages.product*`, and the libraries' `nav.folders.libraries`,
   `nav.library`, `pages.library` and `templates.libraries` (and their two entries in `identicalOnPurpose`), and the
   startups' `nav.folders.startups`, `nav.startup`, `nav.startupsGallery`, `pages.startup`, `pages.startups` and `templates.startups` (and their entry in
   `identicalOnPurpose`), and the AI chat apps' `nav.folders.aiChat`, `nav.aiChatApp`, `pages.aiChat`, `pages.aiChatApp`
   and `templates.aiChat` (and its entry in `identicalOnPurpose`). The `auth`, `commerce`, `marketing` and
   `people` blocks (with `lib/credentials.ts`, `lib/checkout.ts`, `lib/employees.ts` and their catalog groups) go
   too if nothing uses them.
   **The Blog**: to keep it, replace the sample articles in `src/views/blog/articles/` (keep
   `writing-an-article/` — the guides and the draft fixture the dist check needs — or move them) and update the tests
   that name them (`blog.md` §7); to drop it, follow `blog.md` §8. **The MDX editor** never reaches a build: keep it,
   or remove it (`mdx-editor.md` §6) — it goes before the Blog does.
5. Update the tests that name the example pages (`views/main/Sidebar.test.tsx`, `Layout.test.tsx`, `navTree.test.ts`
   "the shipped tree", `routes.test.tsx`, `FullPageLayout.test.tsx`), and this file, `README.md` and the rules where they describe the examples.
6. Keep the design system and the gallery (they never reach a production build). Drop a component nobody will need
   with its folder, its `export *` line and its doc heading. Apart from the templates' `auth`, `commerce`, `marketing` and `people` families the Blocks tier is empty: give the placeholder family
   `general` (`src/blocks/families.ts` and its folder) a real name when the first block arrives.
7. Languages: to drop Hebrew or add another, see `theming-and-languages.md` §5.
8. `yarn test:run && yarn lint && yarn build`, then `git init -b main`, commit, add the remote, push.

## Where the detail is

This file is what every session needs. The rest is in `.claude/rules/`, each file loaded only when the work touches
its `paths:`, so **Read one by hand** when the question is its subject but the files you are on are not:

| File | Loads when you work on | Covers |
| --- | --- | --- |
| [`shell-and-navigation.md`](.claude/rules/shell-and-navigation.md) | `src/views/main/`, `src/routes.tsx`, `src/App.tsx` | The layout, the sidebar tree, routes and their `handle`, page titles and focus, **adding a screen** |
| [`theming-and-languages.md`](.claude/rules/theming-and-languages.md) | `src/theme/`, `src/design-system/theme(s)/`, `src/i18n.ts`, `src/languages.ts`, `src/lib/languagePath.ts`, `src/locales/`, `src/main.tsx` | The themes and the stored choice, light/dark, direction and RTL, the language in the URL, the catalogs, **adding a theme or a language** |
| [`design-system.md`](.claude/rules/design-system.md) | `src/design-system/components/`, `patterns/`, `gallery/`, `src/blocks/`, `src/views/shared/`, `src/views/dev/`, `docs/design/` | **Use it before writing UI**; tiers and imports; the house rules the conventions tests enforce; the gallery; porting more |
| [`screens.md`](.claude/rules/screens.md) | `src/views/**`, `src/data/**` | How a screen is written: its title, strings, unsaved work, mirroring, data from a server |
| [`blog.md`](.claude/rules/blog.md) | `src/views/blog/`, `plugins/`, `src/lib/articleFrontmatter.ts`, `src/lib/localizedText.ts`, `scripts/check-dist-blog.js` | The MDX blog: the article format and frontmatter, the build plugin and its validation, the screens, the components map (**adding an embed**), drafts and the dist check, removing it |
| [`legal-pages.md`](.claude/rules/legal-pages.md) | `src/views/legal/`, `src/views/blog/articles/app-pages/`, `plugins/siteOperator.ts`, `src/lib/siteOperator.ts`, `.env.example` | The optional Privacy Policy and Cookies Notice: **turning them on** (`SITE_PRIVACY_EMAIL`), the build-time fill and on/off switch, `LEGAL_ROUTES`, **editing the texts**, what the checks enforce, removing them |
| [`mdx-editor.md`](.claude/rules/mdx-editor.md) | `src/mdxEditor/`, `plugins/mdxEditorStorage.ts`, `src/views/blog/mdxEditorComponents.ts` | The optional MDX editor: `yarn mdx-editor`, the gating, the storage plugin and **its security model**, the component registry (**adding a component to it**), **removing it** |
| [`testing.md`](.claude/rules/testing.md) | `src/**/*.test.ts(x)`, `src/test/`, `vite.config.ts` | Vitest's two groups, the helpers, what each existing test covers, how to test a screen, what jsdom can't check |

## Commands

The package manager is **Yarn classic (1.22, `yarn.lock` v1)**; never run `npm install` here (it would write a
`package-lock.json` beside `yarn.lock`). On the author's machine Node comes from `fnm`, so run these from a shell
where it is on `PATH`.

```bash
yarn              # install
yarn machines     # the machines' data (../machines → src/views/machines/generated/); dev, build and test* run it first
yarn dev          # http://127.0.0.1:8891 (strictPort)
yarn mdx-editor   # the same, with the MDX editor on (vite --mode mdx-editor, .env.mdx-editor)
yarn build        # tsc -b, then vite build into dist/ (the >500 kB chunk warning is MUI; expected)
yarn lint         # oxlint (.oxlintrc.json)
yarn test:run     # every test once (Vitest: `unit` = *.test.ts, `ui` = *.test.tsx); `yarn test` watches
yarn test:unit    # pure logic only, ~2 s
yarn test:ui      # components and screens on jsdom
yarn test:coverage
yarn theme:bootstrap <id>   # a new theme from a registered one (--from, --name, --name-he, --dry-run; --help)
yarn check:blog-build       # after yarn build: no draft in dist/, each article body in its own chunk, none in the entry
yarn build:static           # yarn build + the server bundle + scripts/prerender.mjs: static HTML per page (static-pages.md)
yarn check:static-build     # after yarn build:static: every page's head, language and content; sitemap; fallback
```

Before calling a change done: `yarn test:run`, `yarn lint` and `yarn build` (which is also the type-check, test files
included via `tsconfig.test.json`), and after a change to the Blog or the build, `yarn check:blog-build` (a second); after a change to the head, the static list or anything a static page renders,
`VITE_SITE_URL=https://example.org yarn build:static && yarn check:static-build`. A change to behaviour comes with a test; a new screen with at least one
(`testing.md`).

## Layout of the source

```text
src/
  main.tsx, App.tsx           boot: i18n first, then the theme provider, then one router per language (appRouter.ts)
  entry-server.tsx            the static build's server entry (renderPage); staticPages.ts the one list of static pages
  routes.tsx                  every route; each names its screen in handle.title
  i18n.ts, languages.ts       i18next set-up and the language list (en, he)
  lib/languagePath.ts         the language prefix in the URL (/he/...)
  lib/download.ts             saving a file the app made: downloadTextFile, downloadJson, downloadBlob, fileSlug
  lib/articleFrontmatter.ts   the Blog's frontmatter schema and the files held together (Node-runnable: `.ts` imports)
  lib/localizedText.ts        { en, he? } data text and its English fallback (Blog titles, sidebar data labels)
  lib/credentials.ts          what a sign-in / sign-up form checks before sending: isEmailAddress, PASSWORD_MIN_LENGTH
  lib/checkout.ts             an order's lines and total, formatMoney, an address and a card and their checks
  lib/employees.ts            the CRUD template's record, its draft and the form's checks
  locales/en.ts, he.ts        the catalogs; he is typed as typeof en
  theme/                      AppThemeWithLang (theme choice + direction + MUI locale), themeChoice, the header's switches
  design-system/theme/        buildTheme, the RTL/LTR emotion caches, ForceLTR, paletteVar/seriesColor, the accessibility overrides, MUI type augmentation
  design-system/themes/       themes as data (default, highContrast, console), registry.ts, series.ts (chart colours), knobs → overrides, contrast.ts,
                              codegen.ts (a theme → its file) and bootstrap.ts (what `yarn theme:bootstrap` writes; scripts/theme-bootstrap.js runs it)
  design-system/boundary.test.ts  what the design system may not import (the app, i18n, the router outside its two places)
  design-system/components/   base components, one folder per section (dialogs/, tables/, forms/, …), each section's index.ts its surface
  design-system/patterns/     whole widgets composed from them: tables/, trees/, forms/, folders/, layout/, toolbars/, cards/, content/, timelines/, graphs/
  design-system/gallery/      the gallery: DesignGallery, discovery of *.gallery.tsx, WithState / WithHook / DialogFrame
  blocks/                     the app's own domain-aware components, by family (families.ts; auth/, commerce/, marketing/, people/ for the templates: docs/design/blocks.md)
  views/main/                 the shell: Layout, FullPageLayout (no sidebar), shellPage (what both frame), Sidebar, nav registries, route handle, page title, the document's head, unsaved work
  assets/share/default.png    the site's share image (link previews)
  views/shared/               ScreenHeader, PlaceholderScreen, InLanguage (words in another language: lang + dir)
  views/<module>/             screens: home/, items/ (the examples), templates/ (whole pages to start from), about/, settings/, dev/design/ (the gallery's route + its Blocks tier), dev/themeEditor/ (the theme editor)
  views/legal/                the optional legal pages: legalPages.ts (LEGAL_ROUTES, on only with SITE_PRIVACY_EMAIL), LegalMain.tsx
  views/blog/                 the Blog: articles.ts (registry), blogPageMeta.ts (a page's metadata), the screens, mdxComponents.tsx (map + MDX_EMBEDS), articles/ (the .mdx files),
                              mdxEditorComponents.ts (what the MDX editor offers of the embeds)
  mdxEditor/                  the optional MDX editor (yarn mdx-editor): enabled.ts (the switch), the lobby, the editor, compileMdx, storageClient
  data/sampleItems.ts         the examples' data — replace with a real source
  test/                       Vitest setup and helpers, tierConventions.ts (the tiers' house rules), importBoundary.ts (import scanning), themeSource.ts (load / type-check a generated theme file)
docs/design/                  the design system's docs: README (tiers, sections, rules, gallery), a doc per section, adding-a-component, blocks.md
plugins/blogArticles.ts       the Blog's Vite plugin: virtual:blog-articles (checked metadata, a lazy import per body, drafts out of builds)
plugins/siteOperator.ts       fills %PRIVACY_EMAIL% in the legal pages' MDX from SITE_* (src/lib/siteOperator.ts)
plugins/mdxEditorStorage.ts   the MDX editor's storage, mounted on the dev server under /__mdx-editor/ only under yarn mdx-editor
scripts/check-dist-blog.js    yarn check:blog-build; scripts/theme-bootstrap.js, yarn theme:bootstrap
scripts/prerender.mjs         yarn build:static's last step; scripts/check-dist-pages.js, yarn check:static-build
```

## Core principles

- **Everything mirrors.** Hebrew is right-to-left, so use logical properties (`paddingInlineStart`, `marginInlineEnd`,
  `borderInlineEnd`, `insetInlineStart`), never left/right. MUI's own `ml`/`mr`/`left` are flipped by the RTL
  stylis plugin, but logical properties are clearer and are what the code uses. Direction-bearing icons (back,
  forward) flip by hand (`views/items/ItemMain.tsx`, `BackIcon`).
- **No literal user-facing text.** Every string is a key in `src/locales/en.ts` *and* `he.ts`. The Hebrew catalog is
  typed as `typeof en`, so a missing key fails `yarn build`. Data (names, descriptions a user wrote) is not chrome:
  show it as written, with `dir="auto"`.
- **One owner for the look.** `AppThemeWithLang` derives direction, the emotion cache and the MUI locale from the
  language and holds the theme choice; do not add a second `ThemeProvider` or `CacheProvider` that sets any of them.
  The one sanctioned exception is `ForceLTR` (`design-system/theme`): it keeps a subtree left to right under Hebrew
  (code, a number with its unit, a chart's axis, a board) — the LTR cache, `direction` and `dir` for that subtree
  only, never the language or the theme.
- **Colours come from the theme**: `text.secondary`, `background.sunken`, `primary.main` in `sx`, or a palette name
  as a component's `color` (`StatusChip`), never a hex literal in a component. Light and dark are CSS variables, so a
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

Repo `git@github.com:kantorv/react-mui-app-boilerplate-2026.git`, branch `main`. Commit and push only when asked.
