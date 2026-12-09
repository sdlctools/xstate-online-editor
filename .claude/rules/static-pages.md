---
paths:
  - "src/entry-server.tsx"
  - "src/staticPages.ts"
  - "src/appRouter.ts"
  - "src/main.tsx"
  - "scripts/prerender.mjs"
  - "scripts/check-dist-*.js"
  - "src/views/main/DocumentHead.tsx"
  - "src/views/main/documentHead.ts"
  - "src/views/main/siteHead.ts"
  - "src/views/main/routeHandle.ts"
  - "src/views/blog/blogRouteMeta.ts"
  - "src/views/blog/blogStaticPages.ts"
  - "src/assets/share/**"
---

# The head, and static pages

Loaded when you work on the document's head, the share images, the static build or the boot. Ported from the chess
app (`~/projects/chess-app/chessapp-analyze-v1` on the author's machine: `src/entry-server.tsx`,
`scripts/prerender.mjs`, `scripts/check-dist-pages.js`, its `documentHead.ts` and `.claude/rules/static-pages.md`),
less its section cards, image checks at render time, COOP/COEP and legal-page rules.

Two parts. **The head is always on**: every page, in every build, renders its description and link-preview tags.
**Static pages are off by default**: `yarn build` is still a plain single-page app; `yarn build:static` also writes
an `index.html` per page that a crawler or a link preview (which runs no JavaScript) can read.

## 1. What every page's head says — `views/main/DocumentHead.tsx`

The shell (`Layout.tsx`) renders `<DocumentHead>`; React 19 hoists each tag into `<head>`. The tags are a pure list,
`documentHeadTags` (`documentHead.ts`), built from the route's `handle` (`routeHandle.ts`) and the app's defaults:

| Tag | From |
| --- | --- |
| `<title>` | `pageTitleOf`: the record's (`usePageTitle`) or `meta.title`, the screen's `pages.*`, the app |
| `description`, `og:description`, `twitter:description` | `meta.description`, else the route's `handle.description` (a catalog key), else **`app.description`** |
| `og:title`, `twitter:title` | the page's own name: the record's or `meta.title`, else the screen's name; the site's on `/` |
| `og:type`; `article:published_time` / `modified_time` / `tag` | `meta.kind` (`article` for a Blog article, else `website`) and its dates and tags |
| `og:site_name`, `og:locale` (+ `og:locale:alternate`) | `app.brandText`; `OG_LOCALES` per language (a new language adds one: a compile error until it does) |
| `og:image` (+ `type`, `alt`), `twitter:card` / `image` | `meta.image` (an asset URL), else the site's `src/assets/share/default.png` with `app.shareImageAlt` |
| `link rel=canonical`, `og:url` | the page's own URL, or the default language's where the page is **not written in** its language |
| `link rel=alternate hreflang` + `x-default` | `meta.languages` (a Blog article: the languages it has a body in), else every language; only with two or more |
| `robots: noindex` | `meta.index === false` — the not-found route and a Blog address that names nothing (and then no canonical) |

- **Absolute URLs need `VITE_SITE_URL`** (`https://example.org`, declared in `src/globals.d.ts`): the canonical,
  `og:url`, the alternates and the image. Its origin is taken, and the path comes from `BASE_PATH` (§3): the site's
  root is `siteRootOf(VITE_SITE_URL, BASE_URL)`. **Unset, those tags are left out** and the rest is written: the head
  is harmless with no configuration. Every page URL ends in a slash (`/blog/x/`), the `index.html` a static host
  serves; the app's own links stay slash-less.
- **A route describes many pages with `handle.meta: (match, language) => PageMeta`** (`routeHandle.ts`) — pure, from
  the address and the app's data, so the browser and the pre-render get the same answer. The Blog's `/blog/*` uses
  `blogRouteMeta` (`views/blog/blogRouteMeta.ts`), an adapter over `blogPageMeta`: its image (relative to
  `articles/`) becomes the published file's hashed URL through an eager `import.meta.glob(…, { query:
  "?url&no-inline" })` — no data URL, which no preview reads. `meta.title` also leads the page title from the first
  render, before the screen reports it in an effect.
- **The share image chain**: the article's own `image` (a translation's first), its folders' walking up, the Blog's
  (`articles/index.mdx`) — all in `blogPageMeta` — then the site's. 1200 × 630 PNG or JPEG; `check:static-build`
  fails one under 600 × 315. Replace `default.png` (language-neutral, no words) and `app.shareImageAlt` with the app's.
- A screen of fixed content that wants its own description adds `description: "<group>.description"` to its
  route's `handle` (both catalogs). A screen with a record already gets the record's name as `og:title`.

## 2. The static build — `yarn build:static`

```text
yarn build:static = yarn build                                  dist/       (unchanged; dist/index.html is the template)
                  → vite build --ssr src/entry-server.tsx       dist-ssr/   (the same app, for Node)
                  → node scripts/prerender.mjs                  dist/<lang-prefix>/<path>/index.html, + the host's files
yarn check:static-build                                         holds dist/ to it (scripts/check-dist-pages.js)
```

- **Which pages: `staticPagePaths()` in `src/staticPages.ts`, the one list** — `STATIC_PAGE_SOURCES`, each a function
  returning unprefixed app paths: `["/", "/about"]`, then `blogStaticPaths` (`views/blog/blogStaticPages.ts`: the
  index, every folder, every published article). **A page joins with one line there**: a path, or its module's own
  function (which may return `[]` when the build turns its feature off — the legal pages do so). Each path is written
  in every language. Only pages that are the same for every reader: never a record of the reader's, a form, a
  screen that reads `localStorage` to decide what it is. `staticPages.test.ts` holds each path to a real route.
- **How** (`src/entry-server.tsx`, `renderPage`): react-router's static handler under the base and the language's
  prefix, the same tree as `main.tsx`'s, React 19's `prerender` with an unbounded `progressiveChunkSize` — it waits
  for the lazy route and every article chunk and writes them in place. Emotion's two caches run in `compat` mode and
  `@emotion/server` extracts what the page used into its head; MUI's `InitColorSchemeScript` goes in too, so a dark
  reader's page is dark before the first paint. React's hoisted tags (§1) are lifted from the front of the markup
  into the head. **One `h1`**: a screen's own heading replaces the shell's in an effect, which does not run in Node,
  so `withOneHeading` drops the shell's where the page has its own. Pages render one at a time (the language is
  global); ~1 s for the shipped 16.
- **The template is kept pristine** as `dist/app-shell.html` before the front page overwrites `dist/index.html`;
  `404.html` is a copy of it. Never use a rendered page as a fallback.
- **`sitemap.xml` and `robots.txt`** only with `VITE_SITE_URL`: every page that is its own canonical, with its
  alternates and `lastmod` (an article's `updated`/`date`).
- **The Blog's old addresses** (`redirectFrom`, `blogRedirects()`): a refresh page at each (`<meta http-equiv=refresh>`
  and the canonical); on `swa`, real 301s instead.
- **A page that fails to render, or a part that fell back to the browser, fails the build** — in practice a
  `useSyncExternalStore` with no server snapshot or a `window` read during render (§4).

## 3. Environment and hosts

| Variable | Read by | Default | What |
| --- | --- | --- | --- |
| `VITE_SITE_URL` | `src/views/main/siteHead.ts` (baked into both bundles; `.env` files work) | unset | The site's origin. With it: canonical, `og:url`, alternates, `og:image`, the sitemap, `robots.txt`. |
| `BASE_PATH` | `vite.config.ts` (`base`) | `/` | The sub-path the site is served under (`/my-app/` for a GitHub Pages project site). Every asset URL, the router's basename (`App.tsx` → `appRouter.ts`, `routerBasename`) and the page URLs follow it. Each base is a build of its own. |
| `DEPLOY_TARGET` | `scripts/prerender.mjs` | unset | unset — any static host: the pages, `404.html`, `app-shell.html`, refresh pages. `gh` — GitHub Pages: also `.nojekyll`, `app-shell.html` dropped (its fallback is `404.html`). `swa` — Azure Static Web Apps: `staticwebapp.config.json` (`navigationFallback` to `app-shell.html`, `/blog/*` excluded so an unknown article is a real 404, the 301s, `nosniff`, a year's cache on `/assets/*`), no refresh pages. |

Example: `BASE_PATH=/my-app/ DEPLOY_TARGET=gh VITE_SITE_URL=https://me.github.io yarn build:static && yarn
check:static-build`, then upload `dist/` (never `dist-ssr/`). A project site on GitHub Pages cannot serve
`robots.txt` at the host's root, so search engines will not read it there; submit the sitemap by hand. Check with
`BASE_PATH=… yarn preview` (the same base as the build).

## 4. The browser takes over — `src/main.tsx`, `src/appRouter.ts`

The app **replaces** a pre-rendered page (`createRoot`), as chess decided (its `docs/static-pages-proposal.md` §7):
nothing can mismatch, because the reader's theme, scheme, sidebar and language are used from the first client
render. `hydrateRoot` would log a mismatch for any non-default theme, a stored sidebar choice, a narrow window or a
stored language. To keep the swap invisible:

- `main.tsx` renders only once `readyToReplace(language)` (`appRouter.ts`) resolves: the router has loaded the
  address's lazy route and every matched route's **`handle.preload`** is in (the Blog's: the article body,
  `preloadBlogDocuments`). An article body loaded ahead answers `React.lazy` synchronously (`lazyDocument` in
  `articles.ts`), so the first render has the text, never "Loading…". A plain build's empty `#root` renders at once.
- Just before rendering, it removes the static `<title>` and every `[data-page-head]` tag: React 19 adds hoisted tags
  beside existing ones rather than adopting them, and the shell renders them all again.
- Emotion's caches pick up the extracted `<style data-emotion>` tags at creation; the color-scheme script has
  already set `data-mui-color-scheme`.

**Server-safe rule** for anything a static page renders: no `window`, `document`, `localStorage` or `matchMedia`
during render unless in a `try` (`readStoredThemeId`, `BlogIndex`'s `readStoredView`) or behind `typeof window`
(`i18n.ts` `initialLanguage`); every `useSyncExternalStore` passes a third argument (the shell's `pageTitle` store,
`useNoticeDismissal`); `useMediaQuery` answers its default in Node. Effects do not run in Node, so reading there is
always safe.

## 5. Tests and checks

- Units: `views/main/documentHead.test.ts` (site root, page URLs, canonical, every tag with and without
  `VITE_SITE_URL`, `noindex`), `routeHandle.test.ts` (`pageMetaOf`, `descriptionKeyOf`, `preloadMatches`),
  `views/blog/blogRouteMeta.test.ts`, `staticPages.test.ts`.
- UI: `views/main/DocumentHead.test.tsx` — the head through the real routes in English and Hebrew (defaults, the
  Blog's article, a page not written in Hebrew, `noindex`; `vi.stubEnv("VITE_SITE_URL", …)` for the absolute tags);
  `views/blog/articlePreload.test.tsx` — a preloaded body renders in the first commit.
- `yarn check:static-build` after `yarn build:static`: every page in every language, one `<title>`, a description,
  `<html lang dir>`, content and one `h1` in `#root`, styles, the Open Graph basics; with `VITE_SITE_URL` the
  canonical (own or the default language's), `og:url`, an `og:image` that is a file in `dist/` of at least 600 × 315,
  the sitemap exactly the self-canonical pages and `robots.txt`; without it, none of those; `404.html` the template;
  each old Blog address leading on.
- In a browser (`CLAUDE.md`, "Verifying in a browser"): `yarn preview` of a static build, open an article in both
  languages, no console error, the head has one `<title>` and one canonical, navigation works.
