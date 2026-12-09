import { describe, expect, it, vi } from "vitest";
import { matchRoutes, type RouteObject } from "react-router";

import { appRoutes } from "./routes";
import { navItems } from "./views/main/navItems";
import { navTree, type NavTreeNode } from "./views/main/navTree";
import { titleKeyOf } from "./views/main/routeHandle";

/** Every route, flattened with its path. */
const flatten = (routes: readonly RouteObject[]): RouteObject[] =>
  routes.flatMap((route) => [route, ...flatten(route.children ?? [])]);

describe("the route table", () => {
  it("names every screen route in its handle", () => {
    // A layout (the shell, `FullPageLayout`) is a route with children; every other route with an element is a screen.
    const screens = flatten(appRoutes).filter((route) => route.element !== undefined && route.children === undefined);
    for (const route of screens) {
      expect((route.handle as { title?: string } | undefined)?.title, route.path ?? "index").toMatch(/^pages\./);
    }
  });

  it("answers every sidebar entry with its own route, not the not-found one", () => {
    for (const { to } of navItems()) {
      const matches = matchRoutes(appRoutes, to) ?? [];
      const leaf = matches[matches.length - 1];
      expect(leaf?.route.path, to).not.toBe("*");
      expect(titleKeyOf(matches.map((match) => ({ ...match, handle: match.route.handle }) as never)), to).toBeDefined();
    }
  });

  it("serves every Blog page by its one route — the folders' pages too", () => {
    const folderPages = (nodes: readonly NavTreeNode[]): string[] =>
      nodes.flatMap((node) => [...(node.kind === "folder" && node.to !== undefined ? [node.to] : []), ...folderPages(node.children ?? [])]);
    const pages = folderPages(navTree()).filter((to) => to.startsWith("/blog"));
    expect(pages).toEqual(["/blog", "/blog/getting-started", "/blog/writing-an-article"]);
    for (const to of [...pages, "/blog/writing-an-article/draft", "/blog/nowhere"]) {
      const matches = matchRoutes(appRoutes, to) ?? [];
      expect(matches[matches.length - 1]?.route.path, to).toBe("/blog/*");
    }
  });

  it("ends on the not-found catch-all", () => {
    const children = appRoutes[0].children ?? [];
    expect(children[children.length - 1].path).toBe("*");
  });

  it("ranks /items/new above /items/:itemId", () => {
    const matches = matchRoutes(appRoutes, "/items/new") ?? [];
    expect(matches[matches.length - 1].route.path).toBe("/items/new");
  });
});

/*
  The MDX editor (`.claude/rules/mdx-editor.md`) is in the table only under
  `yarn mdx-editor` (`VITE_MDX_EDITOR=1`): the modules are loaded afresh with
  the variable set, and without it, so the switch is read as the app reads it.
*/
describe("the MDX editor's routes", () => {
  const load = async (on: boolean) => {
    vi.resetModules();
    vi.stubEnv("VITE_MDX_EDITOR", on ? "1" : "");
    try {
      const [{ appRoutes: routes }, { navItems: items }] = await Promise.all([import("./routes"), import("./views/main/navItems")]);
      return { routes, items: items() };
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  };
  const leafOf = (routes: RouteObject[], to: string) => (matchRoutes(routes, to) ?? []).at(-1)?.route.path;

  it("are there with the switch on — the lobby and the editor, each named, in the Development folder", async () => {
    const { routes, items } = await load(true);
    expect(leafOf(routes, "/dev/mdx-editor")).toBe("/dev/mdx-editor");
    expect(leafOf(routes, "/dev/mdx-editor/edit")).toBe("/dev/mdx-editor/edit");
    expect(items.filter((item) => item.to.startsWith("/dev/mdx-editor")).map(({ to, labelKey, folder }) => ({ to, labelKey, folder }))).toEqual([
      { to: "/dev/mdx-editor", labelKey: "nav.mdxArticles", folder: "development" },
      { to: "/dev/mdx-editor/edit", labelKey: "nav.mdxEditor", folder: "development" },
    ]);
    const children = routes[0].children ?? [];
    expect(children[children.length - 1].path).toBe("*");
  });

  it("are not there without it — plain `yarn dev`: not-found, and no sidebar entry", async () => {
    const { routes, items } = await load(false);
    expect(leafOf(routes, "/dev/mdx-editor")).toBe("*");
    expect(leafOf(routes, "/dev/mdx-editor/edit")).toBe("*");
    expect(items.some((item) => item.to.startsWith("/dev/mdx-editor"))).toBe(false);
  });
});
