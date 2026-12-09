import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../i18n";
import { expectNoAxeViolations, PAGE_STRUCTURE_RULES } from "../../test/axe";
import { renderApp } from "../../test/renderApp";
import { stubNarrowViewport } from "../../test/viewport";
import { SHELL_FOOTER_HEIGHT_VAR } from "../../design-system/components/toolbars";
import { FOOTER_HEIGHT_PX } from "./Footer";
import { SHELL_OPTIONS } from "./shellOptions";

describe("the shell", () => {
  it("renders the header, the sidebar and one main — and no footer, which the boilerplate leaves off", () => {
    renderApp("/items");
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "My App" })).toHaveAttribute("href", "/");
    expect(SHELL_OPTIONS.footer).toBe(false);
    expect(screen.queryByRole("contentinfo")).toBeNull();
    expect(getComputedStyle(screen.getByTestId("layout-root")).getPropertyValue(SHELL_FOOTER_HEIGHT_VAR)).toBe("");
  });

  describe("with the footer turned on (SHELL_OPTIONS.footer)", () => {
    beforeEach(() => {
      SHELL_OPTIONS.footer = true;
    });
    afterEach(() => {
      SHELL_OPTIONS.footer = false;
    });

    it("shows the footer with the app's version, and publishes its height", () => {
      renderApp("/items");
      expect(screen.getByRole("contentinfo")).toBeInTheDocument();
      // The legal pages' links come before it when the build has them (`views/legal/legalPages.test.tsx`).
      expect(screen.getByTestId("layout-footer-version")).toHaveTextContent(/^v\d+\.\d+\.\d+$/);
      expect(getComputedStyle(screen.getByTestId("layout-root")).getPropertyValue(SHELL_FOOTER_HEIGHT_VAR)).toBe(`${FOOTER_HEIGHT_PX}px`);
    });
  });

  it("titles the page from the route, and names main by it", async () => {
    renderApp("/items/new");
    await waitFor(() => expect(document.title).toBe("New item — My App"));
    expect(screen.getByRole("main", { name: "New item" })).toBeInTheDocument();
  });

  it("adds the record a screen reports: a Settings tab", async () => {
    renderApp("/settings/appearance");
    await waitFor(() => expect(document.title).toBe("Appearance — Settings — My App"));
  });

  it("has exactly one h1: the screen's own when it renders one", () => {
    renderApp("/items");
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Items");
    expect(screen.queryByTestId("layout-page-heading")).toBeNull();
  });

  it("titles the page in Hebrew under Hebrew", async () => {
    await i18n.changeLanguage("he");
    renderApp("/about");
    await waitFor(() => expect(document.title).toBe("אודות — האפליקציה שלי"));
  });

  it("answers an unknown address with the not-found page, inside the shell", async () => {
    renderApp("/no/such/page");
    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Page not found — My App"));
  });

  it("moves the focus to the new page's heading after a navigation", async () => {
    const user = userEvent.setup();
    renderApp("/items");
    await user.click(screen.getByRole("link", { name: "About" }));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: "About" })).toHaveFocus());
  });

  it("sends the skip link's focus to main", async () => {
    const user = userEvent.setup();
    renderApp("/items");
    await user.click(screen.getByRole("link", { name: "Skip to main content" }));
    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("toggles the colour scheme from the header", async () => {
    const user = userEvent.setup();
    renderApp("/");
    const toggle = await screen.findByRole("button", { name: "Toggle light and dark mode" });
    await user.click(toggle);
    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-mui-color-scheme", "dark"));
    await user.click(toggle);
    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-mui-color-scheme", "light"));
  });

  it("has a page's structure and no WCAG A / AA violations", async () => {
    renderApp("/items/new");
    await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
  });
});

describe("under the breakpoint", () => {
  it("puts the sidebar in a drawer the header opens, and closes it on a navigation", async () => {
    stubNarrowViewport();
    const user = userEvent.setup();
    const { router } = renderApp("/items");
    expect(screen.queryByRole("navigation", { name: "Main navigation" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    const drawer = await screen.findByRole("dialog", { name: "Main navigation" });
    await user.click(within(drawer).getByRole("link", { name: "About" }));

    expect(router.state.location.pathname).toBe("/about");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Main navigation" })).toBeNull());
  });

  it("keeps the brand name as the home link's accessible name", () => {
    stubNarrowViewport();
    renderApp("/");
    expect(screen.getByRole("link", { name: "My App" })).toBeInTheDocument();
  });
});

describe("the home page", () => {
  it("links a card to each section's first screen", () => {
    renderApp("/");
    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: "Examples" })).toHaveAttribute("href", "/items");
    // The Blog's folder is a page of its own: its card goes there.
    expect(within(main).getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    expect(within(main).getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
    // Settings is the app's own chrome, not a section.
    expect(within(main).queryByRole("link", { name: "Settings" })).toBeNull();
  });

  it("is reached from the not-found page", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/nope");
    await act(() => user.click(screen.getByRole("link", { name: "Go to the home page" })));
    expect(router.state.location.pathname).toBe("/");
  });
});
