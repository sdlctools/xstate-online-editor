# react-mui-app-boilerplate-2026

A starting point for a React app: React 19 + TypeScript (Vite), MUI 9, react-router 8 and i18next, with Vitest tests
and Claude Code docs (`CLAUDE.md`, `.claude/rules/`).

- **Shell:** header (brand, language, light/dark), a sidebar of folders that follows the route (a drawer on narrow
  windows), body, and an optional footer (off by default: `SHELL_OPTIONS.footer` in
  `src/views/main/shellOptions.ts`); page titles, one `h1` per page, focus moved on navigation, a skip link.
- **Languages:** English and Hebrew. The language is in the URL (`/he/items`; English is unprefixed) and Hebrew
  mirrors the whole layout right-to-left.
- **Themes:** default, high contrast and console, each with a light and a dark scheme, picked in Settings → Appearance
  and remembered. A test holds every theme to WCAG AA contrast. A new theme is `yarn theme:bootstrap <id>`, then
  tuned in the **theme editor** at `/dev/theme-editor` in `yarn dev` (every token, the eight chart colours included,
  against a live preview and the contrast report; saves the theme's file by download; dev-only, never in a build).
- **Design system:** 103 base components in 15 sections (dialogs, tables, forms, autocompletes, feedback, states,
  toolbars, navigation, tabs, menus, lists, cards, surfaces, charts, content) and 28 patterns in 10 (data and
  competition tables, trees, folders, split panes and inspectors, Markdown and mermaid, timelines, a commit graph, …),
  each with tests, docs (`docs/design/`) and a **live gallery** at `/dev/design` in `yarn dev` (every variation under
  any theme, light/dark, LTR/RTL; dev-only, never in a build). An empty **Blocks** tier (`src/blocks/`) waits for the
  app's own domain components.
- **Blog:** articles as MDX files (`src/views/blog/articles/`), in folders, in English and Hebrew, read at build time:
  checked frontmatter (a bad file fails the build), one route (`/blog/*`), the sidebar's Blog folder and index pages
  (a list or cards) generated from the files, each article's text its own chunk, images, mermaid diagrams, "On this
  page", drafts shown in `yarn dev` only. How to write one is itself an article (`/blog/writing-an-article/guide`).
- **Legal pages (optional):** a Privacy Policy and a Cookies Notice (`/privacy`, `/cookies`, English and Hebrew),
  written for this boilerplate as templates with `EDIT` comments. Off until you set `SITE_PRIVACY_EMAIL` (in
  `.env.local`, see `.env.example`, or the deploy's environment): the build fills the address in and adds the routes
  and the links (About, and the footer when it is on). Unset, there is no route, chunk or link
  (`.claude/rules/legal-pages.md`).
- **SEO and static pages:** every page renders its description, Open Graph / Twitter tags and share image; with
  `VITE_SITE_URL` also its canonical URL and `hreflang` alternates. Optional `yarn build:static` writes the front
  page, About and every Blog page as static HTML in both languages (plus `sitemap.xml` / `robots.txt`, GitHub Pages /
  Azure Static Web Apps files via `DEPLOY_TARGET`, a sub-path via `BASE_PATH`), which the app replaces when it loads.
  Optionally, an **MDX editor** (`yarn mdx-editor`, dev-only): the articles as a tree, an article's MDX beside its live
  preview, components and images inserted by form, saved into the folder through Vite's dev server.
- **Examples:** a list, a record's own page and a form that guards unsaved work, over sample data
  (`src/views/items/`), plus Home, About and a not-found page.
- **Templates:** whole pages to start from, after MUI's templates but built from this design system, on a layout with
  no sidebar (`src/views/templates/`, `FullPageLayout.tsx`). So far: sign in (one column and two), sign up, a checkout, a marketing page, a skills marketplace (front page, browse, a listing, a product page, a skill's page with a replayed Claude Code session), product pages with a split hero (a utility, a microservice, a learning product), ten JavaScript libraries' landing pages (install tabs, benchmarks, live demos), and in the shell a dashboard and a CRUD list of employees.

```bash
yarn              # install (Yarn classic 1.x, yarn.lock; don't mix in npm)
yarn dev          # http://localhost:5173
yarn mdx-editor   # the same, with the MDX editor at /dev/mdx-editor (dev-only; .claude/rules/mdx-editor.md)
yarn build        # type-check + production build into dist/
yarn lint         # oxlint
yarn test         # Vitest, watching; yarn test:run once, yarn test:unit / test:ui one group
yarn theme:bootstrap ocean   # a new theme: its file, its registry entry, its name in both catalogs
yarn check:blog-build        # after yarn build: no Blog draft in dist/, each article in its own chunk, the legal pages in or out
SITE_PRIVACY_EMAIL=privacy@example.org yarn build   # with the legal pages (or put the line in .env.local)
VITE_SITE_URL=https://example.org yarn build:static   # optional: + a static index.html per page (off in yarn build)
yarn check:static-build      # after yarn build:static: every page's head, language and content; the sitemap
```

| Variable | Default | What |
|---|---|---|
| `VITE_SITE_URL` | unset | The site's address: canonical URLs, `hreflang`, absolute share images; `sitemap.xml` and `robots.txt` in a static build. Unset, those are left out. |
| `BASE_PATH` | `/` | The sub-path the app is served under (`/my-app/` on a GitHub Pages project site). |
| `DEPLOY_TARGET` | unset | `yarn build:static` only: `gh` (GitHub Pages) or `swa` (Azure Static Web Apps, `staticwebapp.config.json`). |

## Starting a new app

1. Copy without history: `git archive HEAD | tar -x -C ../my-app`, then `cd ../my-app && yarn`.
2. Rename: `package.json` `name`; `app.brandText` and `app.description` in `src/locales/en.ts` and `he.ts`; `<title>`
   in `index.html`; the favicon; the share image `src/assets/share/default.png` and `app.shareImageAlt`; the `localStorage` keys `app.language` (`src/i18n.ts`), `app.theme` (`src/theme/themeChoice.ts`),
   `app.sidebar` (`src/views/main/sidebarState.ts`) and `app.blog.view` (`src/views/blog/BlogIndex.tsx`) — the legal
   pages' texts name them too.
3. Replace the examples (`src/views/items/`, `src/data/sampleItems.ts`, their routes, nav entries, catalog keys and
   the tests that name them) with your screens; take what you want from the templates (`src/views/templates/`) and
   drop the rest (`CLAUDE.md` step 4). Keep the Blog and replace its sample articles, or remove it
   (`.claude/rules/blog.md` §8 lists every file and line). The MDX editor never reaches a build; to drop it anyway,
   `.claude/rules/mdx-editor.md` §6.
4. `yarn test:run && yarn lint && yarn build`, then `git init -b main` and push to your repo.

`CLAUDE.md` has the same checklist in more detail, for Claude Code.

## What is where
| Path | What |
|---|---|
| `src/routes.tsx` | Every route. Each has `handle.title` (a `pages.*` key): page title, `main` landmark name, hidden `h1`. |
| `src/views/main/` | The shell: `Layout.tsx` (header, sidebar rail / drawer, body, the optional footer), `FullPageLayout.tsx` (a page with no sidebar), `shellPage.tsx` (title, `h1`, focus — both layouts'), `shellOptions.ts` (what the shell shows), `Sidebar.tsx` (folder tree, one open chain that follows the route) |
| `src/views/main/navFolders.ts`, `navItems.ts` | The sidebar's folders and screens. Adding a screen = a route + an entry in `navItems()` + a string in both catalogs. `singleEntry` folds a one-screen folder into a row; `pinToBottom` puts a folder at the sidebar's foot. |
| `src/i18n.ts`, `src/languages.ts`, `src/lib/languagePath.ts` | Languages. A stored choice redirects an unprefixed address before the first render. |
| `src/locales/en.ts`, `he.ts` | The catalogs. `he` is typed as `typeof en`, so a missing key is a compile error. |
| `src/theme/` | `AppThemeWithLang` (direction, RTL emotion cache, MUI locale and the theme choice, all from one place) and the header's switches. The language switch asks first while a screen declares unsaved work (`useUnsavedWorkGuard`). |
| `src/design-system/` | Themes (`themes/`: data, `registry.ts`, `contrast.ts`), the theme builder with the accessibility overrides, the base components (`components/<section>/`), the patterns (`patterns/<section>/`) and the gallery (`gallery/`). Docs: `docs/design/`. |
| `src/views/blog/`, `plugins/blogArticles.ts`, `src/lib/articleFrontmatter.ts` | The Blog: the articles (`articles/*.mdx`), the build plugin that checks them and makes `virtual:blog-articles`, the registry, the screens, the MDX components map (`mdxComponents.tsx`, `MDX_EMBEDS`) and a page's metadata (`blogPageMeta.ts`). `.claude/rules/blog.md` has the whole. |
| `src/views/legal/`, `plugins/siteOperator.ts`, `src/lib/siteOperator.ts` | The optional legal pages: their routes list (`LEGAL_ROUTES`), the screen, and the build-time fill of `%PRIVACY_EMAIL%`; the texts are `src/views/blog/articles/app-pages/*.mdx`. `.claude/rules/legal-pages.md` has the whole. |
| `src/views/main/DocumentHead.tsx`, `src/staticPages.ts`, `src/entry-server.tsx`, `scripts/prerender.mjs` | The document's head (a route's `handle.meta`), the one list of static pages, and the optional static build. `.claude/rules/static-pages.md` has the whole. |
| `src/mdxEditor/`, `plugins/mdxEditorStorage.ts`, `src/views/blog/mdxEditorComponents.ts` | The optional MDX editor (`yarn mdx-editor`): the lobby and the editor, its storage mounted on the dev server under `/__mdx-editor/`, and the registry of what it offers of the Blog's embeds. `.claude/rules/mdx-editor.md`. |
| `src/views/items/`, `src/data/sampleItems.ts` | The examples. |
| `src/views/templates/`, `src/blocks/auth/`, `src/blocks/commerce/`, `src/blocks/marketing/`, `src/blocks/people/` | The templates and the blocks they are built from. |
| `src/test/` | Vitest setup and helpers: `renderApp(path)`, `expectNoAxeViolations`, viewport and reduced-motion stubs. |

## Conventions
- Use logical CSS properties (`paddingInlineStart`, `marginInlineEnd`, `borderInlineEnd`), never left/right, so a
  screen mirrors under Hebrew without changes.
- No literal UI text: every string is a key in both catalogs. User data is shown as written, with `dir="auto"`.
- Colours from the theme's palette, never hex literals in components.
- UI from the design system first: a section's `index.ts` (`design-system/components/dialogs`), never a deep import.
  A new component is a folder with its test, gallery and doc heading (the conventions tests enforce it).
- A screen with a visible title renders `ScreenHeader` (it takes over the page's `h1`); one that shows a record calls
  `usePageTitle(name)` to put it in the page title.
