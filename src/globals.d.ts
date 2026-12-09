/** The app's version, from `package.json` — defined by `vite.config.ts`. */
declare const __APP_VERSION__: string;

/** Whether this build has the legal pages (`SITE_PRIVACY_EMAIL` set) — defined by `vite.config.ts`; read through `views/legal/legalPages.ts`. */
declare const __LEGAL_PAGES__: boolean;

/** The Blog's manifest, made by `plugins/blogArticles.ts` from `src/views/blog/articles/` (`.claude/rules/blog.md`). */
declare module "virtual:blog-articles" {
  import type { ArticleManifestEntry } from "./lib/articleFrontmatter";
  import type { MDXContent } from "mdx/types";
  /** One article file's metadata, plus a lazy loader for its body (its own chunk) where it has one. */
  export const articles: readonly (ArticleManifestEntry & { load?: () => Promise<{ default: MDXContent }> })[];
}

/** The app's own `import.meta.env` variables (Vite's `ImportMetaEnv`, augmented). */
interface ImportMetaEnv {
  /**
   * The site's address — `https://example.org` — for every absolute URL in a
   * page's head: the canonical, `og:url`, the `hreflang` alternates, the share
   * image; and for `sitemap.xml` / `robots.txt` in `yarn build:static`. The
   * path comes from `BASE_PATH`. Unset, those tags are left out
   * (`.claude/rules/static-pages.md`).
   */
  readonly VITE_SITE_URL?: string;
  /** `"1"` under `yarn mdx-editor` (`.env.mdx-editor`): the MDX editor is on (`src/mdxEditor/enabled.ts`). */
  readonly VITE_MDX_EDITOR?: string;
}
