import { describe, expect, it } from "vitest";
import { matchRoutes } from "react-router";

import { appRoutes } from "./routes";
import { STATIC_PAGE_SOURCES, staticPagePaths } from "./staticPages";
import { blogRedirects, blogStaticPaths } from "./views/blog/blogStaticPages";
import { LEGAL_ROUTES } from "./views/legal/legalPages";

/* The one list of pages a static build writes (`yarn build:static`, `.claude/rules/static-pages.md`). */

describe("staticPagePaths", () => {
  it("lists the front page, About and every published Blog page, each once", () => {
    const paths = staticPagePaths();
    expect(paths.slice(0, 2)).toEqual(["/", "/about"]);
    expect(paths).toEqual(expect.arrayContaining(["/blog", "/blog/getting-started", "/blog/getting-started/first-steps", "/blog/writing-an-article/guide"]));
    expect(new Set(paths).size).toBe(paths.length);
    expect(STATIC_PAGE_SOURCES.length).toBeGreaterThanOrEqual(2);
  });

  it("lists the legal pages while SITE_PRIVACY_EMAIL turns them on (always, under Vitest)", () => {
    expect(LEGAL_ROUTES.map((route) => route.path)).toEqual(["/privacy", "/cookies"]);
    expect(staticPagePaths()).toEqual(expect.arrayContaining(["/privacy", "/cookies"]));
  });

  it("leaves a draft out, even where the manifest lists it (dev, tests)", () => {
    expect(blogStaticPaths()).not.toContain("/blog/writing-an-article/a-draft");
    expect(blogRedirects()).toEqual([]);
  });

  it("names only pages a route answers — never the not-found screen — unprefixed and with no trailing slash", () => {
    for (const path of staticPagePaths()) {
      expect(path, path).toMatch(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
      const matches = matchRoutes(appRoutes, path) ?? [];
      expect(matches.at(-1)?.route.path, path).not.toBe("*");
    }
  });
});
