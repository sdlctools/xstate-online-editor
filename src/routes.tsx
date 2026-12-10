import type { RouteObject } from "react-router";

import { DefaultLayout } from "./views/main/Layout";
import NotFoundMain from "./views/main/NotFoundMain";
import RedirectHome from "./views/main/RedirectHome";
import SettingsMain from "./views/settings/SettingsMain";

/**
 * **The app's routes** — the shell and every screen behind it. Each screen's
 * route names it in its `handle` (`title`, a `pages.*` catalog key): the
 * shell makes the page title, the `main` landmark's name and the page's `h1`
 * of it (`views/main/routeHandle.ts`). `App.tsx` builds the browser router
 * over this; a test can build a memory router over the same table.
 *
 * A screen in the sidebar is also an entry in `views/main/navItems.ts`.
 *
 * The shell, with the not-found catch-all last among its children.
 */
export const appRoutes: RouteObject[] = [
  {
    path: "/",
    element: <DefaultLayout />,
    children: [
      // The home page is Runtime v2 (`views/machines/runtime-v2/`): an XState machine written, drawn and run, seen
      // from any of its actors. Lazy (CodeMirror, sucrase and ELK stay out of the entry chunk). It is a pathless
      // parent of its two addresses, so the page stays mounted between them: `/`, the code as it was left, and
      // `/examples/<id>`, an example loaded (the sidebar's Examples folder, `exampleNav.ts`). Its children render
      // nothing: the page reads which one matched (`useParams`).
      {
        lazy: async () => ({ Component: (await import("./views/machines/runtime-v2/RuntimeV2Main")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesRuntimeV2" },
        children: [{ index: true }, { path: "examples/:exampleId" }],
      },
      // Its address before it was the home page: redirected there, its query (the tab, the view) kept.
      { path: "/machines/runtime-v2", element: <RedirectHome /> },
      // Settings: one tab per segment. `/settings` and an unknown tab land on the first.
      { path: "/settings", element: <SettingsMain />, handle: { title: "pages.settings" } },
      { path: "/settings/:tab", element: <SettingsMain />, handle: { title: "pages.settings" } },
      { path: "*", element: <NotFoundMain />, handle: { title: "pages.notFound" } },
    ],
  },
];
