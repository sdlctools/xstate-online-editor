---
paths:
  - "src/views/blog/**"
  - "plugins/**"
  - "src/lib/articleFrontmatter.ts"
  - "src/lib/localizedText.ts"
  - "scripts/check-dist-blog.js"
---

# The Blog — articles as MDX files

Loaded when you work on `src/views/blog/`, `plugins/`, the frontmatter schema or the dist check. Ported from the
sublimation app's Blog (`~/projects/subappv4/sublimationapp-v4/sublimationapp-front-v5`, on the author's machine),
itself a de-branded copy of the chess app's (`~/projects/chess-app/chessapp-analyze-v1/src/views/blog/`); the dist
check, `InLanguage` and the page-outline test come from chess. The how-to for authors is itself an article:
`articles/writing-an-article/guide.mdx` (people) and `agent-guide.mdx` (coding agents). Articles can also be written in
the optional, dev-only **MDX editor** (`yarn mdx-editor`, `/dev/mdx-editor`; `mdx-editor.md`), which previews with this
map, checks the frontmatter with this schema and saves into `articles/` through the dev server.

## 1. Authoring format

- An article is `src/views/blog/articles/<path>.mdx`, served at `/blog/<path>`; its Hebrew version is
  `<path>.he.mdx` beside it. A folder is a directory, named by its `index.mdx` (+ `index.he.mdx`); its body introduces
  the folder on its page. `articles/index.mdx` is the Blog's own introduction. Names are kebab-case; `index` is no
  article's name.
- **Frontmatter** (`src/lib/articleFrontmatter.ts`, the one schema): *text keys* per file and language — `title`,
  `summary` (required of an article), `description`, `image`, `imageAlt`; *structural keys* in the English file only —
  `order`, `date`, `updated`, `tags`, `draft`, `redirectFrom`. A folder's `index.mdx` takes `title`, `summary`,
  `description`, `order`, `image`, `imageAlt`. `image` is a PNG/JPEG beside the file (`./cover.png`), 1200 × 630
  best, the page's **share image** (`og:image`, `twitter:image`, with `imageAlt` as its words): the article's own, else
  its nearest folder's, else the Blog's (`articles/index.mdx`), else the site's (`static-pages.md` §1). `description`
  (else `summary`) is the page's `<meta name="description">`; `date` / `updated` / `tags` its `article:*` tags.
- **Order** in a folder: `order` first (ascending), then `date` (newest first), then English title. Folders by
  `order`, then title.
- **The body starts at `##`** (the screen draws the title as the one `h1`); a `#` outside fenced code fails the build.
- A translation with frontmatter alone shows its title over the English body; no translation shows the English title
  marked `lang="en" dir="ltr"` (`views/shared/InLanguage.tsx`). An English body under Hebrew is wrapped in the design
  system's `ForceLTR` with `lang="en"` (`ArticleBody`).

## 2. The pipeline — `vite.config.ts`, `plugins/blogArticles.ts`

1. `blogArticles({ dir })` reads every `.mdx` under the folder, runs `readArticleFiles` over the text and answers
   `virtual:blog-articles` (typed in `src/globals.d.ts`): one entry per file — `file`, `path`, `language`, `kind`,
   `meta`, `hasBody`, `draft` — and `load: () => import("/src/views/blog/articles/<file>.mdx")` for each file with a
   body. **Metadata is eager** (the entry chunk), **each body its own chunk**. Drafts are listed under `serve` (dev,
   Vitest) and **dropped from `vite build`** — no entry, no `import()`, no chunk. In dev, adding / editing / removing
   an `.mdx` reloads the manifest. `articles/app-pages/` holds the optional legal pages, not the Blog's
   (`isAppPagePath`; listed only with `appPages`, filled by `plugins/siteOperator.ts` — `legal-pages.md`).
2. `@mdx-js/rollup` (`mdExtensions: []`, `include: /\.mdx$/`, remark-frontmatter + remark-gfm), `enforce: 'pre'`,
   **skipping `?raw` ids** (an editor reads an article's source as `import src from "./x.mdx?raw"`), then
   `react({ include: /\.(mdx|js|jsx|ts|tsx)$/ })`.
3. **Validation fails the build naming the file**: a missing/empty title or summary, an unknown key, a bad value, a
   structural key in a translation, a language the app does not ship (`src/languages.ts`), a translation with no
   English file, an English article with no body, a path that is both article and folder, a `redirectFrom` that is a
   page or claimed twice, a `#` heading, a share `image` that is not there. A folder with no `index.mdx` is a warning.
4. `plugins/blogArticles.ts`, `src/lib/articleFrontmatter.ts`, `src/lib/localizedText.ts` and `src/languages.ts` run in
   Node: they import each other **with the `.ts` extension** and are type-checked by `tsconfig.node.json` too. Keep
   them free of anything Vite-only.

## 3. The screens — `src/views/blog/`

| File | Does |
| --- | --- |
| `articles.ts` | The registry built from the manifest: `BLOG_ARTICLES`, `BLOG_FOLDERS`, `BLOG_ROOT`, `blogPageOf(path)` (article / folder / redirect / missing), `articleDocument` / `folderDocument` (lazy, English fallback; a body loaded ahead by `preloadBlogDocuments` renders without suspending), the tree helpers the sidebar uses |
| `blogPageMeta.ts` | **The metadata seam**: `blogPageMeta(path, language)` → `{ kind, path (canonical), title?, description?, image?, imageAlt?, published?, modified?, tags?, languages }`. Pure, from the registry only — the screens title the page with it (`usePageTitle(meta.title)`), and the head reads it through `blogRouteMeta` |
| `blogRouteMeta.ts` | The `/blog/*` route's `handle.meta` and `handle.preload` (`static-pages.md`): `blogPageMeta` as the shell's `PageMeta` — the share image as its published URL (`blogImageUrl`, an eager `?url&no-inline` glob over `articles/`), `/blog/<path>` as the canonical path, a missing address `index: false`; and the body loaded ahead (`preloadBlogDocuments`) before the app replaces a pre-rendered page |
| `blogStaticPages.ts` | What `yarn build:static` writes of the Blog (`blogStaticPaths`: the index, the folders, the published articles; one source in `src/staticPages.ts`) and its old addresses (`blogRedirects`) |
| `BlogMain.tsx` → `BlogPage.tsx` | The one route `/blog/*` (lazy in `routes.tsx`): a folder → `BlogIndex`, a `redirectFrom` → `<Navigate replace>` (query and hash kept), else `BlogArticle` (which shows "not found" itself) |
| `BlogIndex.tsx` | `/blog` and a folder: breadcrumbs, `h1`, the folder's intro, then a **list** (`BlogLobbyList`: the `DataTable` tree over `blogLobby.ts` — sort, search `?q=`, expand/collapse) or **cards** (`?view=cards`); the choice remembered in `localStorage` **`app.blog.view`** (`VIEW_KEY`) |
| `BlogArticle.tsx` | Breadcrumbs, `ArticleHeader` (h1, Draft chip, dates via `Intl`), `ArticleBody` (Suspense over the lazy MDX), the design system's `DocumentSections` ("On this page", open by default when wide) |
| `mdxComponents.tsx` | **The components map and the embed list** (§4) |
| `embeds.tsx` | The generic embeds: `ArticleImage` (= `Figure`), `EmbedRow`, `NavCards`, `RecentArticles` |

The sidebar's Blog folder is generated: `navFolders.ts` turns `BLOG_FOLDERS` into nested folders with a data `label`
and `to` (a **destination folder**: its row links to its index page, a chevron beside it toggles it), `navItems.ts`
files each article (`label`, `draft`) under its folder (`shell-and-navigation.md` §4). Home's cards and the rail's
menu pick it up with no edit.

## 4. The components map — `mdxComponents.tsx`

- `mdxComponents(labels)` = the design system's `markdownComponents({ headingOffset: 0, internalLink: RouterLink, … })`
  (headings, prose, links — `/…` through react-router —, `CodeBlock` / `InlineCode`, `ProseTable`, ` ```mermaid ` →
  `MermaidDiagram`) plus every entry of `MDX_EMBEDS`. `useMdxComponents()` is the page's, its words from `blog.mdx.*`.
- `MDX_EMBEDS: { name, component, description, example }[]` is **the one list** of what an article may write by name
  (no import). The MDX editor's registry (`mdxEditorComponents.ts`), the author guide's table and the tests read it.
- **Adding an embed**: the component (generic → `embeds.tsx`; domain-specific → a block in `src/blocks/`), an entry in
  `MDX_EMBEDS`, a row in `guide.mdx`'s (and `guide.he.mdx`'s) table, a case in `Blog.test.tsx`, and its entry in the
  MDX editor's registry (`mdxEditorComponents.ts`, `mdx-editor.md` §4 — its test fails until it is there). A tag not
  in the map throws at render.

## 5. Drafts and the dist check

`draft: true` (English file): listed and marked in `yarn dev` and Vitest, absent from `yarn build`.
`yarn check:blog-build` (`scripts/check-dist-blog.js`, after `yarn build`) holds `dist/` to it: **no draft's path or
first sentence anywhere**, **no article body in the entry chunk**, **each published body in the chunk named after its
file**. The fixture `articles/writing-an-article/a-draft.mdx` (also an English-only article and a `redirectFrom`
example) keeps it from passing on nothing — keep it, and never write its path in another article. Each article must
open with a plain sentence of its own (the check finds its chunk by it).

## 6. Articles are repository code

MDX compiles to JavaScript and **runs JSX and expressions by design** — an article can import modules and execute
code. It is reviewed like code, never fed from users or a CMS. Text from outside (a record's description, a comment)
goes through the design system's `MarkdownText`, which runs nothing.

## 7. Tests

`src/lib/articleFrontmatter.test.ts` (schema, files held together, `localizedText`), `blogArticlesPlugin.test.ts`
(the manifest from a temp folder: lazy loaders, drafts dropped in build, errors naming the file, `#` headings, missing
image), `articles.test.ts` (the shipped registry: every published page in both languages, order, fallback, redirects,
the embed list), `blogLobby.test.ts` (the list's rows on a fixture), `blogPageMeta.test.ts`, `blogRouteMeta.test.ts` (the head's view of
it), `articlePreload.test.tsx` (a preloaded body renders at once), `Blog.test.tsx` (the
screens: list and cards, search, the view remembered, an article's parts, the image, the diagram, sections, Hebrew and
the English fallback, the route in the shell, the sidebar), `blogPages.test.tsx` (whole pages in both languages: one
`h1`, no skipped heading level, axe page rules). Adding or renaming a shipped article means updating
`articles.test.ts`, `Blog.test.tsx`, `blogPages.test.tsx` and `views/main/navTree.test.ts`.

## 8. Removing the Blog

Remove the MDX editor first (`mdx-editor.md` §6). The legal pages (`legal-pages.md`) use the Blog's pipeline too:
remove them first, or keep `plugins/blogArticles.ts`, the MDX lines, `ArticleBody` and `mdxComponents.tsx` for them.

Delete `src/views/blog/`, `plugins/`, `src/lib/articleFrontmatter.ts` (+ test) and `scripts/check-dist-blog.js`; the
blog plugin and MDX lines in `vite.config.ts` (back to `plugins: [react()]`) and `plugins/**` + the two `src/lib`
files from `tsconfig.node.json`'s `include`; the `virtual:blog-articles` block in `src/globals.d.ts`; the `/blog/*`
route; `blogNavFolders` and the Blog folder in `navFolders.ts`, the article spread in `navItems.ts`; the `blog`,
`pages.blog`, `nav.folders.blog`, `nav.blogArticle` keys in both catalogs (keep `nav.openFolder` / `closeFolder` if
another destination folder uses them); the `check:blog-build` script; the Blog cases in `navTree.test.ts`,
`Sidebar.test.tsx`, `sidebarCollapse.test.tsx`, `routes.test.tsx` and `Layout.test.tsx`; this file and its mentions
in `CLAUDE.md` and `README.md`. `localizedText.ts`, `InLanguage` and the nav tree's `label` / `draft` / `to` support
are generic and may stay. Optionally drop the dev dependencies `@mdx-js/rollup`, `@mdx-js/mdx`, `remark-frontmatter`,
`@types/mdx` and `yaml`. Then `yarn test:run && yarn lint && yarn build`.
