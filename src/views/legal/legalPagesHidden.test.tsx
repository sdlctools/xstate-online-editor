import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import type { RouteObject } from "react-router";

import { appRoutes } from "../../routes";
import { renderApp } from "../../test/renderApp";
import { SHELL_OPTIONS } from "../main/shellOptions";

/*
  A build whose site operator is not configured — a fresh clone, a plain
  local run, a pull request's build — has no legal pages: no route and no
  link. (No chunk either: `__LEGAL_PAGES__` is `false` there, so `routes.tsx`
  has no `import()` of the screen and the manifest no entry of the documents
  — `yarn build` then `yarn check:blog-build` hold `dist/` to that.)
  Vitest's own build has them (`src/test/siteOperator.ts`), so this file
  stands in for one that does not.
*/

vi.mock("./legalPages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./legalPages")>()),
  LEGAL_PAGES_SHOWN: false,
  LEGAL_ROUTES: [],
}));

const paths = (routes: readonly RouteObject[]): (string | undefined)[] => routes.flatMap((route) => [route.path, ...paths(route.children ?? [])]);

afterEach(() => {
  SHELL_OPTIONS.footer = false;
});

describe("a build with no site operator", () => {
  it("has no /privacy or /cookies route — each is the not-found page", async () => {
    expect(paths(appRoutes)).not.toContain("/privacy");
    expect(paths(appRoutes)).not.toContain("/cookies");
    expect(paths(appRoutes)).toContain("/about");
    renderApp("/privacy");
    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
  });

  it("links to neither from About", () => {
    renderApp("/about");
    expect(screen.queryByTestId("about-legal")).toBeNull();
    expect(screen.queryByRole("link", { name: "Privacy Policy" })).toBeNull();
  });

  it("links to neither from the footer, which keeps its version", () => {
    SHELL_OPTIONS.footer = true;
    renderApp("/items");
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.queryByRole("navigation")).toBeNull();
    expect(footer.queryByRole("link", { name: "Cookies Notice" })).toBeNull();
    expect(footer.getByTestId("layout-footer-version")).toHaveTextContent(`v${__APP_VERSION__}`);
  });
});
