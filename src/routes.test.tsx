import { describe, expect, it } from "vitest";
import { matchRoutes, type RouteObject } from "react-router";

import { appRoutes } from "./routes";
import { navItems } from "./views/main/navItems";
import { titleKeyOf } from "./views/main/routeHandle";

/** Every route, flattened with its path. */
const flatten = (routes: readonly RouteObject[]): RouteObject[] =>
  routes.flatMap((route) => [route, ...flatten(route.children ?? [])]);

const leafOf = (to: string) => (matchRoutes(appRoutes, to) ?? []).at(-1)?.route;

describe("the route table", () => {
  it("names every screen route in its handle", () => {
    // The shell names nothing, nor does a redirect; every other route with an element is a screen (Runtime v2 too, the
    // parent of its two addresses).
    const screens = flatten(appRoutes).filter(
      (route) => (route.element !== undefined || route.lazy !== undefined) && route !== appRoutes[0] && route.path !== "/machines/runtime-v2",
    );
    expect(screens.length).toBeGreaterThan(0);
    for (const route of screens) {
      expect((route.handle as { title?: string } | undefined)?.title, route.path ?? "index").toMatch(/^pages\./);
    }
  });

  it("answers every sidebar entry with its own route, not the not-found one", () => {
    for (const { to } of navItems()) {
      const matches = matchRoutes(appRoutes, to) ?? [];
      expect(matches.at(-1)?.route.path, to).not.toBe("*");
      expect(titleKeyOf(matches.map((match) => ({ ...match, handle: match.route.handle }) as never)), to).toBeDefined();
    }
  });

  it("opens on Runtime v2, gives each project and file an address under it, and keeps its old address as a redirect", () => {
    // Runtime v2 is a pathless parent (the page, its title) of its addresses, so it stays mounted between them.
    const pageOf = (to: string) => (matchRoutes(appRoutes, to) ?? []).at(-2)?.route;
    expect(leafOf("/")).toMatchObject({ index: true });
    expect(pageOf("/")).toMatchObject({ handle: { title: "pages.machinesRuntimeV2" } });
    // Each place's address is the rest of the path: the project and the file are told apart by the projects there are.
    for (const to of ["/examples/basics/starter", "/examples/runtime-v2/draft/main.ts", "/examples/x/lib/utils.ts", "/examples/runtime-v2-draft"]) {
      expect(leafOf(to)?.path, to).toBe("examples/*");
      expect(pageOf(to), to).toBe(pageOf("/"));
    }
    for (const to of ["/projects/abc", "/projects/team/abc/main.ts", "/projects/abc/lib/utils.ts"]) {
      expect(leafOf(to)?.path, to).toBe("projects/*");
      expect(pageOf(to), to).toBe(pageOf("/"));
    }
    // It no longer asks for the sidebar's rail: the sidebar holds its examples.
    expect(pageOf("/")?.handle).toEqual({ title: "pages.machinesRuntimeV2" });
    expect(leafOf("/machines/runtime-v2")?.path).toBe("/machines/runtime-v2");
  });

  it("answers what it no longer has with the not-found page", () => {
    for (const to of ["/machines", "/machines/playground", "/machines/runtime-v1", "/blog", "/about", "/items", "/dev/design", "/dev/theme-editor"]) {
      expect(leafOf(to)?.path, to).toBe("*");
    }
  });

  it("ends on the not-found catch-all", () => {
    const children = appRoutes[0].children ?? [];
    expect(children[children.length - 1].path).toBe("*");
  });
});
