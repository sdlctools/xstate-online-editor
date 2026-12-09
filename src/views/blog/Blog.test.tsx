import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";

import i18n from "../../i18n";
import AppThemeWithLang from "../../theme/AppThemeWithLang";
import { expectNoAxeViolations } from "../../test/axe";
import { renderApp } from "../../test/renderApp";
import BlogArticle from "./BlogArticle";
import BlogIndex, { VIEW_KEY } from "./BlogIndex";

/* The Blog's screens over its shipped articles (`articles/`): the index as a list and as cards, an article and its sections, the one route. */

vi.mock("mermaid", () => ({
  default: {
    initialize: vi.fn(),
    parse: vi.fn(async () => ({ diagramType: "flowchart-v2" })),
    render: vi.fn(async () => ({ svg: '<svg data-drawn="yes"></svg>' })),
  },
}));

const renderAt = (path: string, which: "index" | "article") =>
  render(
    <AppThemeWithLang>
      <MemoryRouter initialEntries={[path]}>{which === "index" ? <BlogIndex /> : <BlogArticle />}</MemoryRouter>
    </AppThemeWithLang>,
  );

const GUIDE = "/blog/writing-an-article/guide";
const AGENT_GUIDE = "/blog/writing-an-article/agent-guide";
const DRAFT = "/blog/writing-an-article/a-draft";
const TOUR = "/blog/writing-an-article/the-blog-and-its-tools";
const FIRST_STEPS = "/blog/getting-started/first-steps";

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

describe("the Blog's index", () => {
  it("is its introduction, then its folders as cards", async () => {
    renderAt("/blog?view=cards", "index");
    expect(screen.getByRole("heading", { level: 1, name: "Blog" })).toBeInTheDocument();
    expect(await screen.findByText(/Every page here is a file in the repository/)).toBeInTheDocument();
    const folders = within(screen.getByTestId("blog-folders")).getAllByRole("link");
    expect(folders.map((c) => c.getAttribute("href"))).toEqual(["/blog/getting-started", "/blog/writing-an-article"]);
    expect(screen.getByRole("link", { name: "Open Writing an article" })).toHaveAttribute("href", "/blog/writing-an-article");
  });

  it("opens a folder: the trail back and its articles, the draft marked", () => {
    renderAt("/blog/writing-an-article?view=cards", "index");
    expect(screen.getByRole("heading", { level: 1, name: "Writing an article" })).toBeInTheDocument();
    expect(within(screen.getByTestId("blog-index-crumbs")).getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    const cards = within(screen.getByTestId("blog-articles")).getAllByRole("link");
    expect(cards.map((c) => c.getAttribute("href"))).toEqual([TOUR, GUIDE, DRAFT, AGENT_GUIDE]);
    expect(screen.getByTestId(`blog-draft-${DRAFT.slice("/blog/".length)}`)).toHaveTextContent("Draft");
  });

  it("is in Hebrew under Hebrew — the folders' own Hebrew names, and the Blog's Hebrew introduction", async () => {
    await i18n.changeLanguage("he");
    renderAt("/blog?view=cards", "index");
    expect(screen.getByRole("heading", { level: 1, name: "בלוג" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "פתיחת כתיבת מאמר" })).toBeInTheDocument();
    expect(await screen.findByText(/כל עמוד כאן הוא קובץ במאגר/)).toBeInTheDocument();
  });
});

describe("the Blog's list", () => {
  const table = () => screen.getByRole("table", { name: "Every folder and article" });
  const links = () => within(table()).getAllByRole("link").map((a) => a.getAttribute("href"));

  it("opens as the list: every folder and article under the page, folders open, each name a link", async () => {
    const { container } = renderAt("/blog", "index");
    expect(screen.queryByTestId("blog-folders")).not.toBeInTheDocument();
    expect(within(table()).getByRole("button", { name: "Collapse Writing an article" })).toHaveAttribute("aria-expanded", "true");
    expect(within(table()).getByRole("link", { name: "Open Writing an article" })).toHaveAttribute("href", "/blog/writing-an-article");
    expect(links()).toEqual(expect.arrayContaining([GUIDE, FIRST_STEPS, "/blog/getting-started"]));
    await expectNoAxeViolations(container);
  });

  it("closes and opens a folder by its arrow or its row, and all of them at once", async () => {
    const user = userEvent.setup();
    renderAt("/blog", "index");
    await user.click(within(table()).getByRole("button", { name: "Collapse Writing an article" }));
    expect(links()).not.toContain(GUIDE);
    // a click on the folder's row, off its name's link
    await user.click(within(table()).getByRole("link", { name: "Open Writing an article" }).closest("tr")!.querySelectorAll("td")[2]);
    expect(links()).toContain(GUIDE);
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(links()).not.toContain(GUIDE);
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(links()).toContain(GUIDE);
  });

  it("searches, opening the folders it finds in", async () => {
    const user = userEvent.setup();
    renderAt("/blog", "index");
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    await user.type(screen.getByRole("searchbox", { name: "Search the articles" }), "frontmatter");
    await waitFor(() => expect(links()).toContain(GUIDE));
    expect(links()).not.toContain(FIRST_STEPS);
    expect(screen.getByRole("button", { name: "Collapse all" })).toBeDisabled();
    await user.clear(screen.getByRole("searchbox", { name: "Search the articles" }));
    await user.type(screen.getByRole("searchbox", { name: "Search the articles" }), "no such words");
    expect(await within(table()).findByText("No article matches the search")).toBeInTheDocument();
  });

  it("lists only what is under a folder's page", () => {
    renderAt("/blog/getting-started", "index");
    expect(links()).toEqual([FIRST_STEPS]);
  });

  it("switches to the cards and remembers it", async () => {
    const user = userEvent.setup();
    const { unmount } = renderAt("/blog", "index");
    await user.click(screen.getByRole("button", { name: "Cards" }));
    expect(screen.getByTestId("blog-folders")).toBeInTheDocument();
    expect(VIEW_KEY).toBe("app.blog.view");
    expect(localStorage.getItem(VIEW_KEY)).toBe("cards");
    unmount();
    renderAt("/blog", "index");
    expect(screen.getByTestId("blog-folders")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("a Blog article", () => {
  it("is its title as h1 and its dates, then its document — prose, tables, code, inline code and an embed", async () => {
    const { container } = renderAt(GUIDE, "article");
    expect(screen.getByRole("heading", { level: 1, name: "The author guide" })).toBeInTheDocument();
    expect(screen.getByTestId("article-dates")).toHaveTextContent("Published Nov 28, 2026");
    expect(await screen.findByRole("heading", { level: 2, name: "2. The frontmatter" })).toBeInTheDocument();
    expect(screen.getAllByRole("table").length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector("pre")).toHaveTextContent("title: My topic");
    expect(screen.getAllByText("src/views/blog/mdxComponents.tsx")[0].tagName).toBe("CODE");
    // `<NavCards folder="getting-started" />`, live.
    expect(within(screen.getByTestId("blog-nav-cards")).getByRole("link", { name: /First steps/ })).toHaveAttribute("href", FIRST_STEPS);
    await expectNoAxeViolations(container);
  });

  it("embeds an image beside it, named, with its caption, and draws a mermaid fence as a diagram", async () => {
    const { container } = renderAt(FIRST_STEPS, "article");
    expect(screen.getByRole("heading", { level: 1, name: "First steps" })).toBeInTheDocument();
    const picture = await screen.findByRole("img", { name: /A sketch of the app's window: a blue header/ });
    expect(picture.getAttribute("src")).toMatch(/cover.*\.png/);
    expect(screen.getByTestId("article-image-caption")).toHaveTextContent("The shell: the header, the sidebar, and the screen in the main area.");
    await waitFor(() => expect(screen.getByTestId("article-diagram")).toHaveAttribute("data-state", "rendered"));
    expect(screen.getByRole("img", { name: "How an article becomes a page" })).toBeInTheDocument();
    // A link into the app, written from the root, goes through the router.
    expect(screen.getByRole("link", { name: "Writing an article" })).toHaveAttribute("href", GUIDE);
    await expectNoAxeViolations(container);
  });

  it("shows its sections in a drawer, h3s nested under their h2", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const user = userEvent.setup();
    renderAt(GUIDE, "article");
    const drawer = await screen.findByTestId("blog-article-sections");
    expect(await screen.findByTestId("blog-sections-toggle")).toHaveAttribute("aria-expanded", "true");
    expect(await within(drawer).findByRole("button", { name: "6. Images" })).toBeInTheDocument();
    // The heading got an anchor id, and picking the row scrolls to it.
    await user.click(within(drawer).getByRole("button", { name: "6. Images" }));
    expect(screen.getByRole("heading", { level: 2, name: "6. Images" }).id).toBe("6-images");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    // The toggle closes and reopens it.
    await user.click(screen.getByTestId("blog-sections-toggle"));
    expect(screen.getByTestId("blog-sections-toggle")).toHaveAttribute("aria-expanded", "false");
    await user.click(screen.getByTestId("blog-sections-toggle"));
    expect(screen.getByTestId("blog-sections-toggle")).toHaveAttribute("aria-expanded", "true");
  });

  it("is in Hebrew where it is written in Hebrew", async () => {
    await i18n.changeLanguage("he");
    renderAt(FIRST_STEPS, "article");
    expect(screen.getByRole("heading", { level: 1, name: "צעדים ראשונים" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: "המעטפת" })).toBeInTheDocument();
    expect(screen.queryByTestId("article-fallback")).not.toBeInTheDocument();
  });

  it("shows an English-only article under Hebrew left to right, marked as English — title and body", async () => {
    await i18n.changeLanguage("he");
    renderAt(DRAFT, "article");
    const heading = screen.getByRole("heading", { level: 1, name: "A draft" });
    expect(heading.querySelector("[lang='en'][dir='ltr']")).not.toBeNull();
    expect(screen.getByTestId("article-draft")).toHaveTextContent("טיוטה");
    const english = await screen.findByText(/This page is unfinished on purpose/);
    expect(english.closest("[lang='en']")).not.toBeNull();
    expect(english.closest("[dir='ltr']")).not.toBeNull();
  });

  it("says so for an address that names no article, with no sections drawer", () => {
    renderAt("/blog/writing-an-article/nowhere", "article");
    expect(screen.getByTestId("blog-article-missing")).toHaveTextContent("There is no article at this address.");
    expect(screen.queryByTestId("blog-sections-toggle")).not.toBeInTheDocument();
  });
});

describe("the Blog's one route, in the shell", () => {
  it("serves a folder, an article and an old address from the same splat, titling each page", async () => {
    const { router } = renderApp("/blog/writing-an-article");
    expect(await screen.findByTestId("blog-index")).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("Writing an article — Blog — My App"));
    await router.navigate(GUIDE);
    expect(await screen.findByRole("heading", { level: 1, name: "The author guide" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("The author guide — Blog — My App"));
    await router.navigate("/blog/writing-an-article/draft?x=1#top");
    await waitFor(() => expect(router.state.location.pathname).toBe(DRAFT));
    expect(router.state.location.search).toBe("?x=1");
  });

  it("titles the Blog's own index by the route alone, and a missing page as not found", async () => {
    const { router } = renderApp("/blog");
    await waitFor(() => expect(document.title).toBe("Blog — My App"));
    await router.navigate("/blog/nowhere");
    expect(await screen.findByTestId("blog-article-missing")).toBeInTheDocument();
  });

  it("files the articles in the sidebar under the Blog, the folder a page of its own", async () => {
    const user = userEvent.setup();
    renderApp(FIRST_STEPS);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "First steps" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    expect(within(nav).getByRole("button", { name: "Close Getting started" })).toHaveAttribute("aria-expanded", "true");
    await user.click(within(nav).getByRole("button", { name: "Open Writing an article" }));
    expect(within(nav).getByRole("link", { name: /A draft/ })).toHaveAttribute("href", DRAFT);
    expect(within(nav).getByTestId("nav-draft-/blog/writing-an-article/a-draft")).toHaveTextContent("Draft");
  });
});
