import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../i18n";
import { expectNoAxeViolations, PAGE_STRUCTURE_RULES } from "../../test/axe";
import { renderApp } from "../../test/renderApp";
import { TEST_SITE_ENV } from "../../test/siteOperator";
import { SHELL_OPTIONS } from "../main/shellOptions";

/*
  The legal pages in a build that has them — Vitest's does
  (`src/test/siteOperator.ts`): their routes inside the shell in both
  languages, the address filled in, the page's structure, and the links from
  About and the footer. `legalPagesHidden.test.tsx` is the build without them.
*/

const EMAIL = TEST_SITE_ENV.SITE_PRIVACY_EMAIL!;

/** Every step deeper than one level below the heading before it (h1 → h3 skips). */
const skips = (levels: readonly number[]) =>
  levels.flatMap((level, index) => (index > 0 && level > levels[index - 1] + 1 ? [`h${levels[index - 1]} → h${level}`] : []));

afterEach(() => {
  SHELL_OPTIONS.footer = false;
});

describe("the legal pages, in a build with a site operator", () => {
  it.each([
    ["en", "/privacy", "Privacy Policy", "What the App stores on your device", "Privacy Policy — My App"],
    ["en", "/cookies", "Cookies Notice", "Everything the App stores", "Cookies Notice — My App"],
    ["he", "/privacy", "מדיניות פרטיות", "מה האפליקציה שומרת במכשיר שלכם", "מדיניות פרטיות — "],
    ["he", "/cookies", "הודעת עוגיות", "כל מה שהאפליקציה שומרת", "הודעת עוגיות — "],
  ] as const)(
    "%s %s: one h1, “%s”, its document's sections in order, the address filled in, axe's page rules",
    async (language, path, h1, firstSection, title) => {
      await i18n.changeLanguage(language);
      renderApp(path);
      expect(await screen.findByRole("heading", { level: 1, name: h1 })).toBeInTheDocument();
      expect(await screen.findByRole("heading", { level: 2, name: firstSection })).toBeInTheDocument();
      await waitFor(() => expect(document.title.startsWith(title)).toBe(true));
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("main", { name: h1 })).toBeInTheDocument();
      const levels = screen.getAllByRole("heading").map((heading) => Number(heading.tagName.slice(1)));
      expect(skips(levels)).toEqual([]);
      const page = screen.getByTestId(`legal-page-${path.slice(1)}`);
      expect(page).toHaveTextContent(EMAIL);
      expect(page).not.toHaveTextContent(/%[A-Z_]+%/);
      expect(page).not.toHaveTextContent("EDIT:");
      // In its own language — no English fallback pinned left to right.
      expect(within(page).queryByTestId("article-fallback")).toBeNull();
      await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
    },
    30000,
  );

  it("gives the address under the data controller, and links the Cookies Notice through the router", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/privacy");
    const controller = await screen.findByRole("heading", { level: 2, name: "Data controller" });
    expect(controller.nextElementSibling).toHaveTextContent(`For any privacy question or request, write to ${EMAIL}.`);
    const page = screen.getByTestId("legal-page-privacy");
    await user.click(within(page).getByRole("link", { name: "Cookies Notice" }));
    expect(router.state.location.pathname).toBe("/cookies");
    expect(await screen.findByRole("heading", { level: 1, name: "Cookies Notice" })).toBeInTheDocument();
  });

  it("are linked from About, which every build has", async () => {
    const user = userEvent.setup();
    const { router } = renderApp("/about");
    const legal = screen.getByRole("list", { name: "Privacy and cookies" });
    expect(within(legal).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    await user.click(within(legal).getByRole("link", { name: "Cookies Notice" }));
    expect(router.state.location.pathname).toBe("/cookies");
    await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
  });

  it("are linked from About in Hebrew", async () => {
    await i18n.changeLanguage("he");
    renderApp("/about");
    const legal = screen.getByRole("list", { name: "פרטיות ועוגיות" });
    expect(within(legal).getByRole("link", { name: "מדיניות פרטיות" })).toHaveAttribute("href", "/privacy");
    expect(within(legal).getByRole("link", { name: "הודעת עוגיות" })).toHaveAttribute("href", "/cookies");
  });

  it("are linked from the footer, when the app turns it on", () => {
    SHELL_OPTIONS.footer = true;
    renderApp("/items");
    const nav = within(screen.getByRole("contentinfo")).getByRole("navigation", { name: "Legal" });
    expect(within(nav).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(within(nav).getByRole("link", { name: "Cookies Notice" })).toHaveAttribute("href", "/cookies");
  });

  it("are not in the sidebar, nor in the Blog", async () => {
    renderApp("/blog/app-pages/privacy");
    expect(await screen.findByTestId("blog-article-missing")).toBeInTheDocument();
    const sidebar = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(sidebar).queryByRole("link", { name: "Privacy Policy" })).toBeNull();
  });
});
