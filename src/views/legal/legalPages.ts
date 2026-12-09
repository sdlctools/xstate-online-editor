/**
 * **The optional legal pages** — the Privacy Policy (`/privacy`) and the
 * Cookies Notice (`/cookies`), `.claude/rules/legal-pages.md`.
 *
 * They exist only in a build whose site operator is configured
 * (`SITE_PRIVACY_EMAIL`, `src/lib/siteOperator.ts`): Vite's `define` sets
 * `__LEGAL_PAGES__`, and without it there is no route, no chunk and no link —
 * rather than a policy with no contact. Vitest's build has them
 * (`src/test/siteOperator.ts`); a test of a build without them mocks this
 * module (`legalPagesHidden.test.tsx`).
 *
 * `LEGAL_ROUTES` is **the one list**: `routes.tsx` makes a route of each, the
 * footer and About link each, and a static prerender's list of paths can
 * spread it in. Pure data — no React, no import of the screen.
 */

export type LegalPageId = "privacy" | "cookies";

/** Every legal page there is, shown or not — the documents' ids, in link order. */
export const LEGAL_PAGES: readonly LegalPageId[] = ["privacy", "cookies"];

export type LegalRoute = {
  page: LegalPageId;
  /** The route's path, with no language prefix — `/he/privacy` is the router's basename's doing. */
  path: `/${LegalPageId}`;
  /** Its `handle.title` and the links' words: a `pages.*` catalog key. */
  title: `pages.${LegalPageId}`;
};

/** Whether this build has the legal pages. */
export const LEGAL_PAGES_SHOWN: boolean = __LEGAL_PAGES__;

/** **The legal pages' routes** in this build — none without a site operator. */
export const LEGAL_ROUTES: readonly LegalRoute[] = LEGAL_PAGES_SHOWN
  ? LEGAL_PAGES.map((page) => ({ page, path: `/${page}`, title: `pages.${page}` }))
  : [];
