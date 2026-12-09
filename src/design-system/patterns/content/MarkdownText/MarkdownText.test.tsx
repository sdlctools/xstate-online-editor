import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, Link as RouterLink, RouterProvider } from "react-router";

import { expectNoAxeViolations } from "../../../../test/axe";
import MarkdownText from "./MarkdownText";
import { isSafeHref } from "./markdownComponents";

vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    parse: vi.fn(async () => ({ diagramType: "flowchart-v2" })),
    render: vi.fn(async () => ({ svg: '<svg data-drawn="yes"></svg>' })),
  },
}));

const DIAGRAM_LABELS = { diagram: "Diagram", source: "Show the source", error: "Can't draw it" };

const stubOverflow = () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
};

describe("MarkdownText", () => {
  it("draws headings one level down, lists, tables, task lists and code, at once", async () => {
    const text = "# Goal\n\nSome **bold** text.\n\n## Scope\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n\n```bash\nyarn test\n```\n\nRun `yarn status`.";
    render(<MarkdownText markdown={text} taskLabels={{ done: "Done:", open: "To do:" }} testId="md" />);
    const root = screen.getByTestId("md");
    expect(root).toHaveAttribute("data-state", "rendered");
    expect(within(root).getByRole("heading", { level: 2, name: "Goal" })).toBeInTheDocument();
    expect(within(root).getByRole("heading", { level: 3, name: "Scope" })).toBeInTheDocument();
    expect(within(root).getByText("bold").tagName).toBe("STRONG");
    expect(within(root).getAllByRole("listitem").length).toBeGreaterThanOrEqual(3);
    expect(within(root).getByRole("table")).toHaveTextContent("12");
    expect(root.querySelector("[data-checked=true]")).toHaveTextContent("Done:");
    expect(within(root).queryByRole("checkbox")).toBeNull();
    await expectNoAxeViolations(root);
  });

  it("draws code through the Content kit: a CodeBlock with its language, an InlineCode", () => {
    render(<MarkdownText markdown={"```bash\nyarn test\n```\n\nRun `yarn status`."} testId="md" />);
    const block = screen.getByTestId("md-code-code");
    expect(block.tagName).toBe("PRE");
    expect(block).toHaveAttribute("dir", "ltr");
    expect(block).toHaveTextContent(/^yarn test$/);
    expect(screen.getByTestId("md-code-language")).toHaveTextContent("bash");
    const inline = screen.getByText("yarn status");
    expect(inline.tagName).toBe("CODE");
    expect(inline).toHaveAttribute("dir", "ltr");
  });

  it("names a scrolling code block and table by codeLabel and tableLabel; without them they wrap", () => {
    stubOverflow();
    const text = "```\nlong\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |";
    const { unmount } = render(<MarkdownText markdown={text} codeLabel="Code" tableLabel="Table" testId="md" />);
    expect(screen.getByRole("region", { name: "Code" })).toBe(screen.getByTestId("md-code-code"));
    expect(screen.getByRole("region", { name: "Table" })).toBe(screen.getByTestId("md-table"));
    unmount();
    render(<MarkdownText markdown={text} testId="md" />);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("runs nothing from the text: JSX, expressions, imports and raw HTML stay text or are dropped", () => {
    const text = 'import x from "./x.js"\n\nexport const y = 1\n\nA {1 + 1} sum.\n\n<script>window.PWNED = 1</script>\n\n<b>raw</b> html\n\n<Custom />';
    render(<MarkdownText markdown={text} testId="md" />);
    const root = screen.getByTestId("md");
    expect(root).toHaveTextContent('import x from "./x.js"');
    expect(root).toHaveTextContent("A {1 + 1} sum.");
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("b")).toBeNull();
    expect((window as unknown as { PWNED?: number }).PWNED).toBeUndefined();
  });

  it("with htmlAsText, raw HTML is shown as its text: a tag-like word stays, nothing becomes an element", async () => {
    const text = "Approved by <user>, <when>.\n\n<script>window.PWNED = 1</script>\n\n- <b>raw</b> in a list\n\n> a <KEY> quoted";
    render(<MarkdownText markdown={text} htmlAsText testId="md" />);
    const root = screen.getByTestId("md");
    expect(root).toHaveTextContent("Approved by <user>, <when>.");
    expect(root).toHaveTextContent("<script>window.PWNED = 1</script>");
    expect(within(root).getByRole("listitem")).toHaveTextContent("<b>raw</b> in a list");
    expect(root.querySelector("blockquote")).toHaveTextContent("a <KEY> quoted");
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector("b")).toBeNull();
    await expectNoAxeViolations(root);
  });

  it("links in-app addresses through the given link, the web in the same tab, and drops unsafe schemes", async () => {
    const text = "[plan](/plans/3) · [web](https://example.com) · [bad](javascript:alert(1))";
    const router = createMemoryRouter([{ path: "*", element: <MarkdownText markdown={text} internalLink={RouterLink} testId="md" /> }]);
    render(<RouterProvider router={router} />);
    const root = await screen.findByTestId("md");
    expect(within(root).getByRole("link", { name: "plan" })).toHaveAttribute("href", "/plans/3");
    const web = within(root).getByRole("link", { name: "web" });
    expect(web).toHaveAttribute("href", "https://example.com");
    expect(web).not.toHaveAttribute("target");
    expect(within(root).queryByRole("link", { name: "bad" })).toBeNull();
    expect(root).toHaveTextContent("bad");
  });

  it("with newTabLabel, a web link opens a new tab and says so in words read, not seen", async () => {
    render(<MarkdownText markdown={"[web](https://example.com) and [here](/a)"} newTabLabel="(opens in a new tab)" testId="md" />);
    const web = screen.getByRole("link", { name: /^web\s*\(opens in a new tab\)$/ });
    expect(web).toHaveAttribute("target", "_blank");
    expect(web).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "here" })).not.toHaveAttribute("target");
    await expectNoAxeViolations(screen.getByTestId("md"));
  });

  it("draws a fenced mermaid block when given the diagram's words", async () => {
    const text = "## Diagram\n\n```mermaid\nflowchart LR\n  a --> b\n```\n\n```bash\nyarn test\n```";
    render(<MarkdownText markdown={text} diagramLabels={DIAGRAM_LABELS} testId="md" />);
    const root = screen.getByTestId("md");
    await waitFor(() => expect(within(root).getByTestId("md-diagram")).toHaveAttribute("data-state", "rendered"));
    expect(within(root).getByRole("img", { name: "Diagram" }).querySelector("svg")).toHaveAttribute("data-drawn", "yes");
    // Any other code block stays code.
    expect(within(root).getByText("yarn test").closest("pre")).toHaveAttribute("dir", "ltr");
  });

  it("without the diagram's words, a mermaid block stays code", () => {
    render(<MarkdownText markdown={"```mermaid\nflowchart LR\n  a --> b\n```"} testId="md" />);
    const root = screen.getByTestId("md");
    expect(within(root).queryByTestId("md-diagram")).toBeNull();
    expect(within(root).getByText(/a --> b/).closest("pre")).toBeInTheDocument();
  });

  it("dense, sets its text as body2", () => {
    render(<MarkdownText markdown={"# Title\n\nSome *words*."} dense testId="md" />);
    const root = screen.getByTestId("md");
    expect(within(root).getByRole("heading", { level: 2, name: "Title" })).toBeInTheDocument();
    expect(within(root).getByText("words").tagName).toBe("EM");
  });

  it("takes another heading offset", () => {
    render(<MarkdownText markdown={"## Part"} headingOffset={0} testId="md" />);
    expect(screen.getByRole("heading", { level: 2, name: "Part" })).toBeInTheDocument();
  });
});

describe("isSafeHref", () => {
  it.each(["/plans/3", "#top", "./a.md", "../b", "https://x.org", "http://x.org", "mailto:a@b.c", "guides/one"])("allows %s", (href) => {
    expect(isSafeHref(href)).toBe(true);
  });
  it.each(["javascript:alert(1)", " JavaScript:x", "data:text/html,x", "vbscript:x", "//evil.example"])("refuses %s", (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});
