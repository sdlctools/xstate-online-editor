---
paths:
  - "src/views/legal/**"
  - "src/views/blog/articles/app-pages/**"
  - "plugins/siteOperator.ts"
  - "src/lib/siteOperator.ts"
  - "src/test/siteOperator.ts"
  - ".env.example"
---

# The legal pages — an optional Privacy Policy and Cookies Notice

Loaded when you work on `src/views/legal/`, the documents in `articles/app-pages/` or the site-operator code. Ported
from the chess app (`~/projects/chess-app/chessapp-analyze-v1`: `plugins/siteOperator.ts`, `src/lib/siteOperator.ts`,
`src/views/legal/`, `docs/in-app-pages.md`, `docs/privacy-policy-checks.md`); the texts are rewritten for this
boilerplate. **They are a template, not legal advice.**

## 1. Turning them on

Off by default. Set the address readers write to about privacy:

```bash
echo 'SITE_PRIVACY_EMAIL=privacy@your-domain.example' >> .env.local   # git-ignored (*.local); see .env.example
```

or the same variable in the deploy's environment (it wins over the file). Then `yarn dev` / `yarn build` have
`/privacy` and `/cookies` (and `/he/…`), inside the shell, linked from **About** always and from the **footer** when
it is on (`SHELL_OPTIONS.footer`). Restart `yarn dev` after changing the file.

- **Unset → no legal pages at all**: no route, no chunk, no link. `vite.config.ts` computes `legalPagesConfigured`
  once and passes it on: `define: { __LEGAL_PAGES__ }` (so `routes.tsx`'s `import()` of the screen is dead code and
  dropped), `blogArticles({ appPages })` (no manifest entry, so no document chunk) and `siteOperator({ enabled })`.
  Only the catalog words (`pages.privacy`, `pages.cookies`) remain in the entry chunk.
- **A language's own address**: `SITE_PRIVACY_EMAIL_HE` fills the `.he.mdx` files (any shipped language: `_<LANG>`),
  else the plain one. One set **without** `SITE_PRIVACY_EMAIL` is half configured and **fails the build**.
- **Any other `SITE_*` variable** (a typo, `_HEB`, `SITE_OPERATOR_NAME`) is warned of and ignored.
- Vitest always builds with them on (`src/test/siteOperator.ts`: `privacy@example.org`), whatever the machine has.

## 2. The pieces

| File | Does |
| --- | --- |
| `src/lib/siteOperator.ts` | Pure, import-free (Node runs it): `OPERATOR_PLACEHOLDERS` (`%PRIVACY_EMAIL%` → `SITE_PRIVACY_EMAIL`), `legalPagesConfigured`, `operatorValue` (language first), `unknownSiteVariables`, `fillOperatorPlaceholders` (escapes MDX's `{ } < >`; an unknown placeholder or a missing value throws) |
| `plugins/siteOperator.ts` | The Vite plugin, `enforce: "pre"`, before the MDX compiler: fills the placeholders in `articles/app-pages/*.mdx`, each in its file's language; **leaves `?raw` alone** (an MDX editor reads and saves the source with the placeholders); a failure names the file. `loadSiteEnv(root)` = Vite's `loadEnv("", root, "SITE_")` |
| `plugins/blogArticles.ts` (`appPages`) | Lists `app-pages/` in the manifest only when on; checks the files either way |
| `src/lib/articleFrontmatter.ts` | `APP_PAGES_FOLDER`, `isAppPagePath` |
| `src/views/blog/articles.ts` | Keeps `app-pages/` out of `BLOG_ARTICLES`, `BLOG_FOLDERS`, `articleFiles()` (so out of the Blog's index, sidebar and `/blog/…`); `appPageFiles()`, `appPageDocument()` |
| `src/views/legal/legalPages.ts` | `LEGAL_PAGES`, `LEGAL_PAGES_SHOWN` (= `__LEGAL_PAGES__`), and **`LEGAL_ROUTES`** — `{ page, path, title }[]`, `[]` when off: the one list `routes.tsx`, About, the footer and the static build's list (`src/staticPages.ts`) read |
| `src/views/legal/LegalMain.tsx` | The screen: `ScreenHeader` (`pages.<page>`, the one `h1`) over `ArticleBody` (the Blog's components, an English fallback pinned LTR) |
| `src/views/legal/legalDocuments.ts` | `legalDocument`, `legalLanguages` |

**Why the documents sit in the Blog's folder** (`articles/app-pages/`) and not beside the screen: they are checked by
the same frontmatter schema, compiled by the same pipeline into lazy chunks, measured by the same dist check, and an
MDX editor that opens the articles folder opens them too. `isAppPagePath` is the one line that keeps them out of the
Blog.

## 3. Editing the texts

`privacy.mdx`, `cookies.mdx` and their `.he.mdx` translations. The body starts at `##` (the screen draws the `h1`);
the frontmatter `title` must equal `pages.<page>` in that language's catalog.

- **`{/* EDIT: … */}` comments** mark what a real app must fill in or check: the date, the hosting provider and its
  privacy statement, the law and regulator of the operator's country, a company as the controller, new storage keys.
  They render nothing. Keep each on **one line** (the dist check reads a body's lines as prose).
- **Never write an address** in a document: `%PRIVACY_EMAIL%` only. The pages name no person and no postal address —
  the app collects nothing, so a contact is all they need (chess's
  `docs/operator-identity-removal-legal-basis.md` reasons it; have a lawyer confirm if the app earns money or is run
  from the EU/UK).
- They claim: the app keeps only the listed `localStorage` keys, sets no cookie, loads nothing from another origin,
  has no analytics, accounts or server. **A change that breaks a claim** (analytics, sign-in, an API, a font service,
  an embed, a host that sets a cookie) rewrites both pages in both languages before it ships.
- Adding a placeholder: an entry in `OPERATOR_PLACEHOLDERS` (its variable), then use it in the texts; every check
  follows. Adding a page: a document pair, an id in `LEGAL_PAGES`, `pages.<id>` in both catalogs, its tests.

## 4. What the checks enforce

- `src/lib/siteOperator.test.ts`: on / off / half configured, language values, unknown variables, filling and escaping.
- `src/views/legal/siteOperatorPlugin.test.ts`: filled per language; `?raw`, other files and a disabled build untouched;
  an unknown placeholder fails naming the file. `blogArticlesPlugin.test.ts`: `appPages: false` lists none, still checks.
- `src/views/legal/legalDocuments.test.ts`: **every file of the app that touches browser storage is known** (a scan of
  `src/` for `localStorage` / `sessionStorage` / `indexedDB` / `storageKey` / `useNoticeDismissal` / `document.cookie`,
  less tests, the design system, the dev screens and the dev-only MDX editor) and **every key it keeps is named in both pages in both languages**;
  no `document.cookie`; both pages in both languages; titles = catalogs; the cross links; the Privacy Policy ends with
  the data controller; `%PRIVACY_EMAIL%` the only placeholder and no literal address; the EDIT comments one line each;
  the `LEGAL_ROUTES` shape. A new stored key fails it until the pages name it.
- `legalPages.test.tsx`: `/privacy`, `/cookies` in English and Hebrew through the real shell (one `h1`, page title,
  no skipped heading level, the address filled, no `EDIT:` shown, axe page rules); the links from About (both
  languages) and the footer; not in the sidebar or at `/blog/app-pages/…`. `legalPagesHidden.test.tsx` (mocks
  `legalPages.ts`): no route (not found), no About section, no footer links.
- `yarn check:blog-build` (after `yarn build`, **with the same `SITE_*` environment**): off — no document's text, no
  `privacy-*` / `cookies-*` / `LegalMain-*` chunk; on — each document in its own chunk, the screen's chunk, no
  `%PLACEHOLDER%` left.
- Not automatic: what the **host** does (`curl -sI <site> | grep -i set-cookie`; whether you can read its logs).
  Check after any hosting change and update the *Hosting and server logs* section.

## 5. Removing them

Delete `src/views/legal/`, `articles/app-pages/`, `plugins/siteOperator.ts`, `src/lib/siteOperator.ts` (+ test),
`src/test/siteOperator.ts`, `.env.example`'s lines; in `vite.config.ts` the site-env block, the `siteOperator` plugin,
`appPages` and `__LEGAL_PAGES__` (+ `src/globals.d.ts`); `legalRoutes` in `routes.tsx`; the About section and the
footer's links; `pages.privacy` / `pages.cookies` / `about.legal` / `footer` in both catalogs; the legal block of
`scripts/check-dist-blog.js`; the two files from `tsconfig.node.json`; this file and its mentions in `CLAUDE.md`,
`README.md` and `blog.md`. `APP_PAGES_FOLDER` / `appPages` may stay (harmless with no folder).
