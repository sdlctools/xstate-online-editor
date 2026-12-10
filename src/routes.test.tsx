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
    // A layout (the shell) is a route with children; a redirect names nothing; every other route is a screen.
    const screens = flatten(appRoutes).filter(
      (route) => (route.element !== undefined || route.lazy !== undefined) && route.children === undefined && route.path !== "/machines/runtime-v2",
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

  it("opens on Runtime v2, and keeps its old address as a redirect", () => {
    expect(leafOf("/")).toMatchObject({ index: true, handle: { title: "pages.machinesRuntimeV2" } });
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
