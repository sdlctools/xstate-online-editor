/**
 * **The app, rendered ahead of time** — the server entry of `yarn
 * build:static` (`vite build --ssr src/entry-server.tsx`, into `dist-ssr/`),
 * which `scripts/prerender.mjs` loads in Node to write every page of
 * `staticPagePaths()` (`src/staticPages.ts`) in every language into `dist/`
 * as a static `index.html`. A crawler and a link preview read that HTML; a
 * person's browser then loads the same JavaScript as ever, which **replaces**
 * it (`createRoot`, `src/main.tsx`). `.claude/rules/static-pages.md`.
 *
 * This file renders; the script writes. Per page it gives the markup of
 * `#root`, the styles the page used (emotion's, extracted) and its head — the
 * tags the shell renders (`views/main/DocumentHead.tsx`), which React 19
 * writes ahead of the markup in a render with no `<head>` of its own.
 *
 * - **The same tree as the browser's** — `AppThemeWithLang`, `CssBaseline`,
 *   the app's routes — over react-router's static handler, under the
 *   deployment's base and the page's language prefix.
 * - **React 19's `prerender`** waits for every lazy route and chunk (each
 *   article is one) and every `Suspense` boundary; with the chunk size
 *   unbounded it writes what they hold in place, so the page reads the same
 *   with JavaScript off.
 * - **What only a browser has stays out of render**: `localStorage` and
 *   `matchMedia` are read in a `try` or behind a guard, each
 *   `useSyncExternalStore` has a server snapshot. A part that falls back to
 *   the browser fails the build.
 */
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { createStaticHandler, createStaticRouter, StaticRouterProvider, type UIMatch } from "react-router";
import CssBaseline from "@mui/material/CssBaseline";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import createEmotionServer from "@emotion/server/create-instance";
import type { EmotionCache } from "@emotion/cache";

import i18n, { rtlLanguages, supportedLanguages, type AppLanguage } from "./i18n";
import AppThemeWithLang from "./theme/AppThemeWithLang";
import { ltrCache, rtlCache } from "./design-system/theme";
import { appRoutes } from "./routes";
import { routerBasename } from "./lib/languagePath";
import { pageMetaOf } from "./views/main/routeHandle";
import { siteRoot as siteRootOfBuild } from "./views/main/siteHead";

export { staticPagePaths } from "./staticPages";
export { blogRedirects } from "./views/blog/blogStaticPages";
export { pageUrlOf, withTrailingSlash } from "./views/main/documentHead";
export { localizedAppPath } from "./lib/languagePath";
export { supportedLanguages, defaultLanguage, rtlLanguages } from "./languages";

/** `VITE_SITE_URL` with the base, as the build baked it — `undefined` where unset (no sitemap, no robots.txt). */
export const siteRoot: string | undefined = siteRootOfBuild();
/** Vite's `base` — `BASE_PATH`, `/` by default. */
export const basePath: string = import.meta.env.BASE_URL;

export type RenderedPage = {
  /** `#root`'s markup. */
  html: string;
  /** The `<style>` tags of what the page used. */
  styles: string;
  /** The head's tags — the title, the description, the canonical, the previews' — as React wrote them. */
  head: string;
  dir: "ltr" | "rtl";
  /** For the sitemap: whether the page is indexed, the languages it is written in, its last change. */
  page: { index: boolean; languages: readonly AppLanguage[]; modified?: string };
  /** What went wrong while it rendered — a part that fell back to the browser. The build fails on any. */
  errors: string[];
};

// Styles are cached for extraction, not written beside each element.
for (const cache of [ltrCache, rtlCache]) cache.compat = true;

const resetCache = (cache: EmotionCache) => {
  for (const key of Object.keys(cache.inserted)) delete cache.inserted[key];
  for (const key of Object.keys(cache.registered)) delete cache.registered[key];
};

/** React's hoisted tags, written before the markup in a render with no `<head>`: they go to the head. */
const splitHoisted = (markup: string): { head: string; body: string } => {
  const tag = /^(?:<link\b[^>]*>|<meta\b[^>]*>|<title\b[^>]*>[\s\S]*?<\/title>)/;
  const head: string[] = [];
  let body = markup;
  for (let match = tag.exec(body); match !== null; match = tag.exec(body)) {
    head.push(match[0]);
    body = body.slice(match[0].length);
  }
  return { head: head.join("\n    "), body };
};

/**
 * **One `h1`**: the shell renders a hidden one unless the screen says it
 * renders its own — which it says in an effect, and effects do not run here.
 * So where the page holds a heading of its own, the shell's goes.
 */
const SHELL_HEADING = /<h1\b[^>]*\bdata-shell-heading=""[^>]*>[\s\S]*?<\/h1>/;
export const withOneHeading = (markup: string): string => {
  const shell = SHELL_HEADING.exec(markup);
  if (shell === null) return markup;
  const rest = markup.slice(0, shell.index) + markup.slice(shell.index + shell[0].length);
  return /<h1\b/.test(rest) ? rest : markup;
};

/** The script MUI writes into a page's head, so a dark-mode reader's page is dark before the first paint. */
export const colorSchemeScript = (): string =>
  renderToStaticMarkup(<InitColorSchemeScript attribute="data-mui-color-scheme" />);

/** **One page, in one language** — `path` unprefixed, as `staticPagePaths` lists it. */
export async function renderPage(path: string, language: AppLanguage): Promise<RenderedPage> {
  await i18n.changeLanguage(language);
  const basename = routerBasename(import.meta.env.BASE_URL, language);
  const handler = createStaticHandler(appRoutes, { basename });
  const url = `http://prerender${basename.replace(/\/$/, "")}${path === "/" ? "/" : `${path}/`}`;
  const context = await handler.query(new Request(url));
  if (context instanceof Response) throw new Error(`prerender: ${path} answers a redirect (${context.status})`);
  const router = createStaticRouter(handler.dataRoutes, context);

  const dir = rtlLanguages.includes(language) ? "rtl" : "ltr";
  const cache = dir === "rtl" ? rtlCache : ltrCache;
  resetCache(cache);
  const errors: string[] = [];
  const { prelude } = await prerender(
    <AppThemeWithLang>
      <CssBaseline enableColorScheme />
      <StaticRouterProvider router={router} context={context} hydrate={false} />
    </AppThemeWithLang>,
    {
      progressiveChunkSize: Number.POSITIVE_INFINITY,
      signal: AbortSignal.timeout(60_000),
      onError: (error) => {
        errors.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
      },
    },
  );
  const { head, body: markup } = splitHoisted(await new Response(prelude).text());
  const body = withOneHeading(markup);
  const emotion = createEmotionServer(cache);
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body));

  const matches = context.matches.map(
    (match): UIMatch => ({
      id: match.route.id,
      pathname: match.pathname,
      params: match.params,
      loaderData: undefined,
      handle: match.route.handle,
    }),
  );
  const meta = pageMetaOf(matches, language);
  return {
    html: body,
    styles,
    head,
    dir,
    errors,
    page: {
      index: meta?.index ?? true,
      languages: meta?.languages ?? supportedLanguages,
      ...((meta?.modified ?? meta?.published) !== undefined && { modified: meta?.modified ?? meta?.published }),
    },
  };
}
