import { blogStaticPaths } from "./views/blog/blogStaticPages";
import { LEGAL_ROUTES } from "./views/legal/legalPages";

/**
 * **The pages a static build writes** (`yarn build:static`,
 * `.claude/rules/static-pages.md`) — the one list. Each source gives
 * unprefixed app paths (`/about`, `/blog/getting-started`); every path is
 * rendered in every language, into `dist/<lang-prefix>/<path>/index.html`.
 *
 * **A page joins by a line here**: a path, or a function of its own module
 * that lists its pages (and may list none, as a feature switched off by the
 * build does). Only pages anyone may read, the same for every reader — never
 * a reader's record, a form, or a page that reads `localStorage` to decide
 * what it is; those reach the app through the host's fallback.
 */
export const STATIC_PAGE_SOURCES: readonly (() => readonly string[])[] = [
  // The front page and the About screen.
  () => ["/", "/about"],
  // The Blog: its index, folders and published articles.
  blogStaticPaths,
  // The legal pages (`legal-pages.md`), when SITE_PRIVACY_EMAIL turns them on; none otherwise.
  () => LEGAL_ROUTES.map((route) => route.path),
];

/** Every page the static build writes, each once, in the list's order. */
export const staticPagePaths = (): string[] => [...new Set(STATIC_PAGE_SOURCES.flatMap((source) => source()))];
