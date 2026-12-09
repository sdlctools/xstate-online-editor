import { createBrowserRouter, type UIMatch } from "react-router";

import type { AppLanguage } from "./i18n";
import { routerBasename } from "./lib/languagePath";
import { appRoutes } from "./routes";
import { preloadMatches } from "./views/main/routeHandle";

type Router = ReturnType<typeof createBrowserRouter>;

let current: { language: AppLanguage; router: Router } | undefined;

/**
 * **The router for a language**. Its `basename` is the deployed sub-path
 * (Vite's `base`, "/" by default) followed by the language's prefix ("he";
 * none for English), so every route and every link the app makes stays under
 * both (`lib/languagePath.ts`). A router cannot change its basename, so a
 * change of language makes a new one — at the address the language switch
 * has already moved to — and retires the old.
 */
export const routerFor = (language: AppLanguage): Router => {
  if (current?.language !== language) {
    current?.router.dispose();
    current = { language, router: createBrowserRouter(appRoutes, { basename: routerBasename(import.meta.env.BASE_URL, language) }) };
  }
  return current.router;
};

/**
 * **Ready to replace a page the build rendered ahead of time** (`src/main.tsx`,
 * `.claude/rules/static-pages.md`): the router has loaded the address's lazy
 * route, and what its routes ask to load first (`handle.preload` — the Blog's
 * article body) is in. Then the app's first render draws the page as the
 * static markup had it, with no empty or "Loading…" frame between the two.
 * Never rejects: at worst the app renders as it always does.
 */
export const readyToReplace = async (language: AppLanguage): Promise<void> => {
  const router = routerFor(language);
  if (!router.state.initialized) {
    await new Promise<void>((resolve) => {
      const unsubscribe = router.subscribe((state) => {
        if (!state.initialized) return;
        unsubscribe();
        resolve();
      });
    });
  }
  const matches = router.state.matches.map(
    (match): UIMatch => ({ id: match.route.id, pathname: match.pathname, params: match.params, loaderData: undefined, handle: match.route.handle }),
  );
  await preloadMatches(matches, language).catch(() => undefined);
};
