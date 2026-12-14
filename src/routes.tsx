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
      // from any of its actors. Lazy (sucrase and ELK stay out of the entry chunk; Monaco is a lazy chunk of its own). It is a pathless
      // parent of its addresses, so the page stays mounted between them: `/`, Runtime v2's example;
      // `/examples/<id>/<file>`, a shipped example's file; `/projects/<id>/<file>`, a file of the reader's own
      // project (no file: the project's entry, `main.ts`); a folder of a place, or its top (`/projects/team`,
      // `/examples`), that folder's page (`runtime-v2/FolderView.tsx`). The sidebar's Examples and My projects
      // folders link to the projects (`views/machines/projects/projectNav.ts`). Its children render nothing: the page reads which one
      // matched (`runtime-v2/useOpenProject.ts`), and replaces an example's address from before projects
      // (`/examples/runtime-v2-draft`) by its project's.
      {
        lazy: async () => ({ Component: (await import("./views/machines/runtime-v2/RuntimeV2Main")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesRuntimeV2" },
        // `/local/<id>/<file>`: a project of the Local folder, on disk (`yarn local`); with it off, the page sends the
        // address home (`useOpenProject.ts`), so nothing about it shows.
        children: [{ index: true }, { path: "examples/*" }, { path: "projects/*" }, { path: "local/*" }],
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
