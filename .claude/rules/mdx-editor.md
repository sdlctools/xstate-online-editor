---
paths:
  - "src/mdxEditor/**"
  - "plugins/mdxEditorStorage.ts"
  - "src/views/blog/mdxEditorComponents.ts"
  - ".env.mdx-editor"
---

# The MDX editor — optional, dev-only

Loaded when you work on `src/mdxEditor/`, its storage plugin or its component registry. Ported from the chess app's
editor (`~/projects/chess-app/chessapp-analyze-v1/src/mdxEditor/`, on the author's machine) without anything chess:
no PGNs, no Library lookups, no gallery-source step, no share preview. The Blog itself is `blog.md`.

## 1. What it is

A writer's tool for the Blog's articles (`src/views/blog/articles/`), in the browser, **only under `yarn mdx-editor`**:

- **The lobby** — `/dev/mdx-editor` (*Development → Articles (MDX editor)*), `ArticlesLobby.tsx`: the articles folder
  as it is on disk, a `DataTable` tree (folders open and shut, each article's title, date, Draft chip, translations
  under it, its images), a search, per row Edit / open on the Blog / Delete, rows ticked to delete together
  (`deletionPlan.ts` + `DeletePicksDialog`: a folder whole, an article with its translations), and a mark wherever
  git has not got a file as it is.
- **The editor** — `/dev/mdx-editor/edit` (`?article=<file>` opens one, `?new` starts one), `MdxEditor.tsx`: the
  MDX in a textarea beside a live preview drawn with the Blog's own map (`useMdxComponents`), compiled in the browser
  (`compileMdx.ts`: `@mdx-js/mdx`'s `evaluate`, remark-frontmatter + remark-gfm as the build has them; `useCompiled`:
  300 ms after typing stops, the newest compile wins, the last good render kept under an error that says its line and
  column; `PreviewBoundary` contains a component that throws). Code / split / preview toggle; the panes scroll
  together (`scrollSync.ts` + `useScrollSync.ts`, a zero-height `SourceLineMarker` before each top-level block);
  Content and Metadata tabs (`MetadataPane` + `metadataYaml.ts`: a form or the raw YAML over the one text, checked by
  `articleFrontmatter`'s validator, comments and unknown keys kept; the preview draws `ArticleHeader` from it).
  **Save** / **Save as** (`SaveArticleDialog`: a folder in a `TreeView`, or a new sub-folder made with a stub
  `index.mdx`; refused where the files the article reads — its share `image`, its image imports — would not be
  beside it), **Delete article** (`DeleteArticleDialog`: its translations with it, the images it imports if ticked),
  Copy / Download, **Ctrl/⌘+S**, and a read-only **git status** (`GitStatusDialog` + `useGitStatus`). The draft lives
  in `sessionStorage` (`app.dev.mdxEditor.draft`), so a reload keeps it; that is why it asks no "leave the page?".
- **Sections**: **Components** (`ComponentsDialog`: the embeds in the content, each a form over its props beside its
  code and preview — `SettingsForm` + `componentSettings.ts`, the JSX attribute reader/writer — and Add, picking one
  from the registry, inserted at the caret) and **Images** (`ImagesDialog`: the `<ArticleImage>`s, and Add — the file
  written beside the article, imported, its alt text asked for).

Its own words are English and not in the catalogs (`design-system.md` §4: a developer's tool, like the gallery and
the theme editor); only its two page titles (`pages.mdxArticles`, `pages.mdxEditor`), its two sidebar entries
(`nav.*`) and the article page's Edit button (`blog.editInEditor`) are catalog keys.

## 2. Running it — `yarn mdx-editor`

`yarn mdx-editor` is `vite --mode mdx-editor`: Vite reads `.env.mdx-editor` (committed: `VITE_MDX_EDITOR=1`) and
nothing else changes — same port, same HMR, Vite's flags pass on (`yarn mdx-editor --port 5303`). A custom mode skips
`.env.development`; the repo has none, and an app that adds one should repeat what it needs in `.env.mdx-editor` (or
`.env.local`, which every mode reads). The one switch:

- **The app** reads `MDX_EDITOR_ENABLED` (`src/mdxEditor/enabled.ts` = `import.meta.env.DEV &&
  import.meta.env.VITE_MDX_EDITOR === "1"`, the variable typed in `src/globals.d.ts`): the two routes, spread into
  `routes.tsx`'s `devRoutes` with `lazy` imports; the two entries in `navItems.ts`'s *Development* spread; the Edit
  `IconAction` on an article's page (`BlogArticle.tsx`).
- **The dev server** mounts the storage only when `server.config.env.VITE_MDX_EDITOR === "1"`
  (`plugins/mdxEditorStorage.ts`, `apply: "serve"`).

Plain `yarn dev` has neither (the routes are not-found, `/__mdx-editor/*` is Vite's HTML fallback); Vitest runs in mode
`test`, so the shipped-tree and sidebar tests never see the editor; and a production build has `DEV` false, so every
gated spread is constant-folded away with its `import()` — after `yarn build`, the editor's code, its routes and
`__mdx-editor` are nowhere in `dist/` (only the catalogs' three strings, as the theme editor's title ships). Never
set `VITE_MDX_EDITOR=1` globally (`.env`, Vitest's config).

## 3. The storage, and its security model — `plugins/mdxEditorStorage.ts`

A Vite plugin, not a separate process: `configureServer` mounts `storageMiddleware` under **`/__mdx-editor/`** on the
dev server itself (`GET /folders`, `GET /git-status`, `GET /importers?path=`, `PUT /files`, `DELETE /files`; the
header comment has the shapes). `storageClient.ts` calls the same origin; nothing in it throws (a stopped server is a
"Nothing answers" dialog with Retry). The dev server listens on loopback, but **any page the developer has open on any
site can make the browser send a request to `localhost:5173`**, so:

| Guard | Against |
| --- | --- |
| `Host` must be loopback (`localhost`, `127.0.0.1`, `[::1]`, any port) — and Vite's own `allowedHosts` check runs first | DNS rebinding |
| An `Origin`, when sent, must be the server's own (`http(s)://<Host>`); a `Sec-Fetch-Site`, when sent, `same-origin`; no `Access-Control-*` header is ever sent | Another site reading or writing, another local port included |
| A write (PUT, DELETE) must carry an `Origin` and be `Content-Type: application/json` | A form post or a `no-cors` fetch (JSON forces a preflight, which is never granted) |
| Paths relative to the articles folder only: no absolute path, drive letter, `..`, `.`, empty segment, backslash or NUL | Writing outside the folder |
| Blog names (folders and `.mdx`: lower-case words and dashes, `.he` for a translation); images `[A-Za-z0-9._-]` | Odd file names |
| Extension allow-list: `.mdx`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`; an image only as base64, an article only as text | Writing code or config |
| Symlinks resolved (`realpath`) and kept inside the folder; a link to nothing refused; a folder delete never follows a link, never the root | Escaping through a link |
| Body cap `MAX_BODY_BYTES` (20 MB) → 413, read only after the request was accepted | Memory |
| `git` through `execFileSync` with fixed arguments (`rev-parse`, `status --porcelain=v1 -z … -- .`), nothing from the request; read only — the editor never commits | Command injection |
| A delete checks every path before any goes; a write over an existing file needs `overwrite` (the editor asks) | Accidents |

Dropped from chess's port-5172 service: its CORS headers, its `OPTIONS` answer and the `MDX_EDITOR_ORIGINS` list —
the editor is now same-origin, so cross-origin is simply refused. Remember the rest of the dev server serves the
whole checkout to loopback anyway; the guards above are about **writes** and about **other sites**, not about a
process on the same machine.

## 4. The component registry — `src/views/blog/mdxEditorComponents.ts`

App-owned, beside `MDX_EMBEDS`, and read by the editor only (so it never ships): `MDX_EDITOR_COMPONENTS` is one
`EditorComponent` per embed, in `MDX_EMBEDS`'s order — `{ name, label, summary (the embed's description), snippet(),
settings: SettingField[], viaImages? }`. It feeds the Components dialog's Add list, `componentsIn` (which embeds in
the content are listed and edited), the settings form, and the Images dialog (`IMAGE_COMPONENT` = `ArticleImage`,
`viaImages`). A `SettingField` is `text` (`keepEmpty` for `alt=""`), `number` (written `{n}`), `slider` (`%`/`vh`),
`switch` (`on` = the component's default, written only when it differs) or `choice` (`none` leaves the prop out); a
prop the form does not know is kept as written. Only self-closing elements are edited by form (`EmbedRow`, which
wraps children, is inserted but not listed).

**Adding an app's MDX component to the editor**: first add it to the Blog (`blog.md` §4: the component, its
`MDX_EMBEDS` entry, the guide's table, a `Blog.test.tsx` case); then an entry in `EDITOR_ENTRIES` here — a label, a
`snippet` that compiles and renders with no import, and its props as `settings`. `mdxEditorComponents.test.ts` holds
the registry to `MDX_EMBEDS` (one entry each, none stale), checks every name is in `mdxComponents`, every snippet
compiles and names its component, and its form writes it back unchanged.

There is no separate component gallery page (chess had one): the Components dialog already shows each embed with its
form and live preview, and `/dev/design` is the gallery of the design system underneath.

## 5. Tests

`storageHandler.test.ts` (real temp folders: the path guard, symlink attacks, who it answers, writes, conflicts,
stub indexes, images as base64, git with fixed arguments, deletes all-or-nothing, and the middleware behind a real
`node:http` server with the 413 cap), `compileMdx.test.ts`, `scrollSync.test.ts`, `metadataYaml.test.ts`,
`deletionPlan.test.ts`, `componentSettings.test.ts`, `contentElements.test.ts`, `assetImports.test.ts`,
`storageClient.test.ts`, `views/blog/mdxEditorComponents.test.ts`, and the screens: `ArticlesLobby.test.tsx`,
`MdxEditor.test.tsx` (`fetch` stands in for the storage — the client is part of what is tested). `routes.test.tsx`
loads the route table and the sidebar with `vi.stubEnv("VITE_MDX_EDITOR", "1")` + `vi.resetModules()`, and without.
The server code under `plugins/` is type-checked by `tsconfig.node.json`.

## 6. Removing the editor

Delete `src/mdxEditor/`, `plugins/mdxEditorStorage.ts`, `src/views/blog/mdxEditorComponents.ts` (+ test),
`.env.mdx-editor` and this file; the `mdx-editor` script in `package.json`; the `mdxEditorStorage` import and plugin
line in `vite.config.ts`; the `VITE_MDX_EDITOR` lines in `src/globals.d.ts`; the `MDX_EDITOR_ENABLED` import and
spread in `routes.tsx` and `views/main/navItems.ts` (and their two icon imports), and the Edit `IconAction` with its
imports in `views/blog/BlogArticle.tsx`; the `pages.mdxArticles`, `pages.mdxEditor`, `nav.mdxArticles`,
`nav.mdxEditor` and `blog.editInEditor` keys in both catalogs; the "MDX editor's routes" block in `routes.test.tsx`;
its mentions in `CLAUDE.md`, `README.md`, `blog.md` and the two `writing-an-article/guide` articles. Then the dev
dependency `@mdx-js/mdx` may go (`yarn remove @mdx-js/mdx`; `@mdx-js/rollup`, `remark-frontmatter`, `remark-gfm` and
`yaml` stay for the Blog). `yarn test:run && yarn lint && yarn build`.

To keep it but ship an app without it, do nothing: it is never in a build.
