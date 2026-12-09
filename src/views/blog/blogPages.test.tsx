import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";

import i18n from "../../i18n";
import { expectNoAxeViolations, PAGE_STRUCTURE_RULES } from "../../test/axe";
import { renderApp } from "../../test/renderApp";

/*
  The Blog's pages, whole: the real routes inside the real shell, in both
  languages — one `h1`, an outline that never skips a level (an article's
  document starts at `##` under the screen's `h1`), and axe's page-structure
  rules. Idea from the chess app's `pageOutline.test.tsx`.
*/

vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    parse: vi.fn(async () => ({ diagramType: "flowchart-v2" })),
    render: vi.fn(async () => ({ svg: '<svg data-drawn="yes"></svg>' })),
  },
}));

/** The page's headings, in document order, as `h<level> <name>`. */
const outline = () => screen.getAllByRole("heading").map((heading) => `h${heading.tagName.slice(1)} ${heading.textContent?.trim()}`);

/** Every step deeper than one level below the heading before it (h1 → h3 skips). */
const skips = (levels: readonly number[]) =>
  levels.flatMap((level, index) => (index > 0 && level > levels[index - 1] + 1 ? [`h${levels[index - 1]} → h${level}`] : []));

describe("the Blog's pages, whole", () => {
  it.each([
    ["en", "/blog", "Blog", undefined],
    ["en", "/blog/writing-an-article", "Writing an article", undefined],
    ["en", "/blog/getting-started/first-steps", "First steps", "The shell"],
    ["en", "/blog/writing-an-article/guide", "The author guide", "1. The file"],
    ["en", "/blog/writing-an-article/agent-guide", "Writing articles: a playbook for coding agents", "1. Files and addresses"],
    ["en", "/blog/writing-an-article/the-blog-and-its-tools", "The Blog and its tools", "1. What you get"],
    ["he", "/blog", "בלוג", undefined],
    ["he", "/blog/getting-started/first-steps", "צעדים ראשונים", "המעטפת"],
    ["he", "/blog/writing-an-article/guide", "המדריך לכותבים", "1. הקובץ"],
    ["he", "/blog/writing-an-article/the-blog-and-its-tools", "הבלוג והכלים שלו", "1. מה מקבלים"],
    ["he", "/blog/writing-an-article/a-draft", "A draft", "Not in the build"],
  ] as const)(
    "%s %s has one h1, “%s”, an outline with no skipped level, and passes axe's page rules",
    async (language, path, h1, firstSection) => {
      await i18n.changeLanguage(language);
      renderApp(path);
      await waitFor(() => {
        expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(h1);
      });
      // An article's document is a lazy chunk: wait for its first section.
      if (firstSection !== undefined) expect(await screen.findByRole("heading", { level: 2, name: firstSection })).toBeInTheDocument();
      expect(screen.getAllByRole("main")).toHaveLength(1);
      const levels = screen.getAllByRole("heading").map((heading) => Number(heading.tagName.slice(1)));
      expect(skips(levels), outline().join("\n")).toEqual([]);
      await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
    },
    30000,
  );
});
