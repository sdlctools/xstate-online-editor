import type { RouteObject } from "react-router";

import { DefaultLayout } from "./views/main/Layout";
import NotFoundMain from "./views/main/NotFoundMain";
import HomeMain from "./views/home/HomeMain";
import SettingsMain from "./views/settings/SettingsMain";
import AboutMain from "./views/about/AboutMain";
import ItemMain from "./views/items/ItemMain";
import ItemsMain from "./views/items/ItemsMain";
import NewItemMain from "./views/items/NewItemMain";
import { LEGAL_ROUTES } from "./views/legal/legalPages";
import { blogRouteMeta, blogRoutePreload } from "./views/blog/blogRouteMeta";
import { MDX_EDITOR_ENABLED } from "./mdxEditor/enabled";
import MachinesMain from "./views/machines/MachinesMain";
import { loadMachine } from "./views/machines/machineData";

/**
 * **The Development section's routes** — dev-only (`yarn dev`), and this
 * array is the whole of the gate: the design gallery, every component of the
 * design system (`docs/design/README.md`) — one splat route, so moving between
 * its pages keeps the gallery (and its switches) mounted — and the theme
 * editor, which writes a theme's file (`design-system/themes/codegen.ts`).
 *
 * Each screen is loaded on demand through the route's own `lazy`, not a
 * static import: with `import.meta.env.DEV` replaced by `false` in a
 * production build there is no reference left, so no chunk is emitted.
 */
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: "/dev/design/*",
        lazy: async () => ({ Component: (await import("./views/dev/design/DesignMain")).default }),
        // Arriving at the address itself, nothing to show for the frame the screen takes to load.
        hydrateFallbackElement: <></>,
        // A wide screen with a navigation of its own: it opens with the sidebar narrowed to its rail.
        handle: { title: "pages.designSystem", sidebar: "collapsed" },
      },
      {
        // The theme editor: every token of a theme against a live preview and the contrast report; saves by download.
        path: "/dev/theme-editor",
        lazy: async () => ({ Component: (await import("./views/dev/themeEditor/ThemeEditorMain")).default }),
        hydrateFallbackElement: <></>,
        // Three columns (sections, fields, preview): it opens with the sidebar narrowed to its rail.
        handle: { title: "pages.themeEditor", sidebar: "collapsed" },
      },
      // The MDX editor (`src/mdxEditor/`, `.claude/rules/mdx-editor.md`): the Blog's files, and an article's MDX beside
      // its live preview, saved through the dev server — only under `yarn mdx-editor` (MDX_EDITOR_ENABLED), not plain `yarn dev`.
      ...(MDX_EDITOR_ENABLED
        ? [
            {
              path: "/dev/mdx-editor",
              lazy: async () => ({ Component: (await import("./mdxEditor/LobbyMain")).default }),
              hydrateFallbackElement: <></>,
              handle: { title: "pages.mdxArticles" },
            },
            {
              path: "/dev/mdx-editor/edit",
              lazy: async () => ({ Component: (await import("./mdxEditor/EditorMain")).default }),
              hydrateFallbackElement: <></>,
              // Two panes side by side: it opens with the sidebar narrowed to its rail.
              handle: { title: "pages.mdxEditor", sidebar: "collapsed" },
            },
          ]
        : []),
    ]
  : [];

/**
 * **The optional legal pages' routes** — `/privacy` and `/cookies`, one per
 * entry of `LEGAL_ROUTES` (`views/legal/legalPages.ts`,
 * `.claude/rules/legal-pages.md`), each screen loaded with its route. Only in
 * a build whose site operator is configured: `__LEGAL_PAGES__` is replaced by
 * `false` otherwise, so the `import()` is gone and no chunk is emitted.
 */
const legalRoutes: RouteObject[] = __LEGAL_PAGES__
  ? LEGAL_ROUTES.map(({ page, path, title }) => ({
      path,
      lazy: async () => {
        const { default: LegalMain } = await import("./views/legal/LegalMain");
        return { element: <LegalMain page={page} /> };
      },
      hydrateFallbackElement: <></>,
      handle: { title },
    }))
  : [];

/**
 * **The app's routes** — the shell and every screen behind it. Each screen's
 * route names it in its `handle` (`title`, a `pages.*` catalog key): the
 * shell makes the page title, the `main` landmark's name and the page's `h1`
 * of it (`views/main/routeHandle.ts`). `App.tsx` builds the browser router
 * over this; a test can build a memory router over the same table.
 *
 * A screen in the sidebar is also an entry in `views/main/navItems.ts`.
 *
 * The shell, with the not-found catch-all last among its children. (A page
 * with no sidebar would go on `FullPageLayout` instead — no shipped route
 * does today.)
 */
export const appRoutes: RouteObject[] = [
  {
    path: "/",
    element: <DefaultLayout />,
    children: [
      { index: true, element: <HomeMain />, handle: { title: "pages.home" } },
      // Settle's machines (`views/machines/`): the Machines page, then each machine's simulator. The simulator loads
      // with its route (`lazy`: XState and ELK stay out of the entry chunk), and its loader brings the machine's
      // generated file (`null` for an id no machine has: the screen says so).
      { path: "/machines", element: <MachinesMain />, handle: { title: "pages.machines" } },
      // The Playground (`views/machines/playground/`): any XState machine, written, drawn and run. A static segment,
      // so it ranks above `:machineId`; lazy (CodeMirror, sucrase, ELK); the sidebar narrowed to its rail.
      {
        path: "/machines/playground",
        lazy: async () => ({ Component: (await import("./views/machines/playground/PlaygroundMain")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesPlayground", sidebar: "collapsed" },
      },
      // The same Playground in tabs (`views/machines/playground-tabs/`): code, graph, status, context, snapshot, the
      // controls above them. The Playground above stays as it is.
      {
        path: "/machines/playground-tabs",
        lazy: async () => ({ Component: (await import("./views/machines/playground-tabs/PlaygroundTabsMain")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesPlaygroundTabs", sidebar: "collapsed" },
      },
      // Runtime v1 (`views/machines/runtime-v1/`): the tabbed Playground seen from any actor of the machine, opening on
      // the draft agentic runtime (the issue flow invoking agent sessions, scripts and a permission broker).
      {
        path: "/machines/runtime-v1",
        lazy: async () => ({ Component: (await import("./views/machines/runtime-v1/RuntimeV1Main")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesRuntimeV1", sidebar: "collapsed" },
      },
      // Runtime v2 (`views/machines/runtime-v2/`): Runtime v1 opening on a reworked draft (namespaced events, one
      // station at the root, gates as parallel prerequisites), its controls grouped by namespace.
      {
        path: "/machines/runtime-v2",
        lazy: async () => ({ Component: (await import("./views/machines/runtime-v2/RuntimeV2Main")).default }),
        hydrateFallbackElement: <></>,
        handle: { title: "pages.machinesRuntimeV2", sidebar: "collapsed" },
      },
      {
        path: "/machines/:machineId",
        loader: ({ params }) => loadMachine(params.machineId),
        lazy: async () => ({ Component: (await import("./views/machines/MachineMain")).default }),
        hydrateFallbackElement: <></>,
        // Three columns (cases, the machine, the facts): it opens with the sidebar narrowed to its rail.
        handle: { title: "pages.machine", sidebar: "collapsed" },
      },
      // The examples (`views/items/`): a list, a form, and each record's own
      // page. `new` is a static segment, so it ranks above `:itemId`
      // whatever the order.
      { path: "/items", element: <ItemsMain />, handle: { title: "pages.items" } },
      { path: "/items/new", element: <NewItemMain />, handle: { title: "pages.newItem" } },
      { path: "/items/:itemId", element: <ItemMain />, handle: { title: "pages.item" } },
      // The Blog (`views/blog/`, `.claude/rules/blog.md`): one route for every article, folder and old address —
      // what an address is, the articles' own frontmatter says (`views/blog/articles.ts`). Its screens load with
      // the route (`lazy`), so Markdown, mermaid's loader and the list's table stay out of the entry chunk; the
      // registry the sidebar reads is the metadata alone.
      {
        path: "/blog/*",
        lazy: async () => ({ Component: (await import("./views/blog/BlogMain")).default }),
        hydrateFallbackElement: <></>,
        // `meta`: each address's own title, description, languages and share image for the head; `preload`: its body,
        // before the app replaces a page the build rendered ahead of time (`blogRouteMeta.ts`, `static-pages.md`).
        handle: { title: "pages.blog", meta: blogRouteMeta, preload: blogRoutePreload },
      },
      { path: "/about", element: <AboutMain />, handle: { title: "pages.about" } },
      // The legal pages, when the build has them — linked from About (and the footer, when it is on), not the sidebar.
      ...legalRoutes,
      // Settings: one tab per segment. `/settings` and an unknown tab land on the first.
      { path: "/settings", element: <SettingsMain />, handle: { title: "pages.settings" } },
      { path: "/settings/:tab", element: <SettingsMain />, handle: { title: "pages.settings" } },
      // The Development section — dev-only; see `devRoutes` above.
      ...devRoutes,
      // `index: false`: no canonical, and `noindex` (`views/main/DocumentHead.tsx`).
      { path: "*", element: <NotFoundMain />, handle: { title: "pages.notFound", meta: () => ({ index: false }) } },
    ],
  },
];
