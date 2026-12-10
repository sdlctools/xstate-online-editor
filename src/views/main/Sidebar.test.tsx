import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import { Link, MemoryRouter } from "react-router";

import i18n from "../../i18n";
import AppThemeWithLang from "../../theme/AppThemeWithLang";
import { expectNoAxeViolations } from "../../test/axe";
import SideBar from "./Sidebar";
import type { NavTreeNode } from "./navTree";

const renderAt = (path: string, tree?: NavTreeNode[], extra?: React.ReactNode, expandAll = false) =>
  render(
    <AppThemeWithLang>
      <MemoryRouter initialEntries={[path]}>
        <SideBar tree={tree} expandAll={expandAll} />
        {extra}
      </MemoryRouter>
    </AppThemeWithLang>,
  );

const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
const folder = (name: string) => within(nav()).getByRole("button", { name });
const link = (name: string) => within(nav()).queryByRole("link", { name });

describe("the shipped sidebar", () => {
  it("is Runtime v2, the home page, current there, then the Examples folder, shut", async () => {
    renderAt("/");
    expect(link("Runtime v2")).toHaveAttribute("href", "/");
    expect(link("Runtime v2")).toHaveAttribute("aria-current", "page");
    // The one folder: the examples, shut while no example is open.
    expect(within(nav()).getAllByRole("button")).toEqual([folder("Examples")]);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
    await expectNoAxeViolations(nav());
  });

  it("opens the Examples folder down to the example on screen, marks it, and keeps the page's query in the examples' links", async () => {
    const user = userEvent.setup();
    renderAt("/examples/starter?tab=graph");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Basics")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Runtime v1")).toHaveAttribute("aria-expanded", "false");
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("aria-current", "page");
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("href", "/examples/starter?tab=graph");
    expect(link("Runtime v2")).not.toHaveAttribute("aria-current");
    // Runtime v2's own link is the page as it was left, not an example's.
    expect(link("Runtime v2")).toHaveAttribute("href", "/");
    await user.click(folder("Runtime v2"));
    expect(link("Draft: the station, gates and runs by request")).toHaveAttribute("href", "/examples/runtime-v2-draft?tab=graph");
    await expectNoAxeViolations(nav());
  });

  it("names the examples' folders in Hebrew, and mirrors with the page", async () => {
    await i18n.changeLanguage("he");
    renderAt("/examples/starter");
    const hebrewNav = screen.getByRole("navigation", { name: "ניווט ראשי" });
    expect(within(hebrewNav).getByRole("button", { name: "דוגמאות" })).toHaveAttribute("aria-expanded", "true");
    expect(within(hebrewNav).getByRole("button", { name: "יסודות" })).toHaveAttribute("aria-expanded", "true");
    expect(within(hebrewNav).getByRole("button", { name: "סביבת ריצה v1" })).toHaveAttribute("aria-expanded", "false");
    expect(document.documentElement).toHaveAttribute("dir", "rtl");
  });

  it("is not current elsewhere", () => {
    renderAt("/settings/appearance");
    expect(link("Runtime v2")).not.toHaveAttribute("aria-current");
  });
});

/*
  The sidebar's behaviour over a tree of its own (`tree` is injectable): the
  shipped one is a single row. Labels that are no catalog key are shown as
  written (i18next's fallback), so a fixture names its rows in plain words.
*/
const icon = FolderRoundedIcon;
const screenNode = (to: string, labelKey: string): NavTreeNode => ({ kind: "screen", id: to, labelKey, icon, to });
const fixture: NavTreeNode[] = [
  { kind: "folder", id: "examples", labelKey: "Examples", icon, children: [screenNode("/items", "Items"), screenNode("/items/new", "New item")] },
  {
    kind: "folder",
    id: "docs",
    labelKey: "Docs",
    label: { en: "Docs", he: "מסמכים" },
    icon,
    keepFolder: true,
    to: "/docs",
    children: [
      {
        kind: "folder",
        id: "docs/guides",
        labelKey: "Guides",
        label: { en: "Guides", he: "מדריכים" },
        icon,
        keepFolder: true,
        to: "/docs/guides",
        children: [{ ...screenNode("/docs/guides/one", "Article"), label: { en: "First steps" } }],
      },
    ],
  },
  screenNode("/about", "About"),
  { kind: "folder", id: "development", labelKey: "Development", icon, children: [screenNode("/dev/one", "One"), screenNode("/dev/two", "Two")] },
];

describe("a sidebar of folders", () => {
  it("shows the top level, every folder shut", () => {
    renderAt("/", fixture);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
    expect(link("Docs")).toHaveAttribute("href", "/docs");
    expect(folder("Open Docs")).toHaveAttribute("aria-expanded", "false");
    expect(link("About")).toHaveAttribute("href", "/about");
    expect(folder("Development")).toHaveAttribute("aria-expanded", "false");
    expect(link("Items")).toBeNull();
  });

  it("opens the chain to the route's screen and marks it the current page", () => {
    renderAt("/items/new", fixture);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(link("New item")).toHaveAttribute("aria-current", "page");
    expect(link("Items")).not.toHaveAttribute("aria-current");
    expect(folder("Development")).toHaveAttribute("aria-expanded", "false");
  });

  it("marks a top-level row current by an exact match only", () => {
    renderAt("/about", fixture);
    expect(link("About")).toHaveAttribute("aria-current", "page");
  });

  it("opens one folder at a time, and a second click shuts it", async () => {
    const user = userEvent.setup();
    renderAt("/", fixture);
    await user.click(folder("Examples"));
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    await user.click(folder("Development"));
    expect(folder("Development")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
    await user.click(folder("Development"));
    expect(folder("Development")).toHaveAttribute("aria-expanded", "false");
  });

  it("follows a navigation to a screen under another folder", async () => {
    const user = userEvent.setup();
    renderAt("/items", fixture, <Link to="/dev/one">go to one</Link>);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("link", { name: "go to one" }));
    expect(folder("Development")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
  });

  it("has no WCAG A / AA violations, folders open", async () => {
    renderAt("/items/new", fixture);
    await expectNoAxeViolations(nav());
  });

  it("has a folder that is a page of its own: its name a link, its chevron a toggle named with it", async () => {
    const user = userEvent.setup();
    renderAt("/docs", fixture);
    expect(link("Docs")).toHaveAttribute("aria-current", "page");
    // Being on its page opens it: its sub-folders show, each a page of its own too.
    expect(folder("Close Docs")).toHaveAttribute("aria-expanded", "true");
    expect(link("Guides")).toHaveAttribute("href", "/docs/guides");
    expect(link("First steps")).toBeNull();
    await user.click(folder("Open Guides"));
    expect(link("First steps")).toHaveAttribute("href", "/docs/guides/one");
    await user.click(folder("Close Docs"));
    expect(folder("Open Docs")).toHaveAttribute("aria-expanded", "false");
    expect(link("Docs")).toHaveAttribute("aria-current", "page");
  });

  it("names data labels in Hebrew under Hebrew, and marks an English-only one as English", async () => {
    await i18n.changeLanguage("he");
    renderAt("/docs/guides/one", fixture);
    const nav = () => screen.getByRole("navigation", { name: "ניווט ראשי" });
    expect(within(nav()).getByRole("link", { name: "מסמכים" })).toHaveAttribute("href", "/docs");
    expect(within(nav()).getByRole("link", { name: "מדריכים" })).toHaveAttribute("href", "/docs/guides");
    const article = within(nav()).getByRole("link", { name: "First steps" });
    expect(article).toHaveAttribute("aria-current", "page");
    expect(within(article).getByText("First steps")).toHaveAttribute("lang", "en");
    expect(within(article).getByText("First steps")).toHaveAttribute("dir", "ltr");
    await expectNoAxeViolations(nav());
  });
});

describe("a deeper tree", () => {
  const tree: NavTreeNode[] = [
    {
      kind: "folder",
      id: "top",
      labelKey: "Examples",
      icon,
      children: [
        {
          kind: "folder",
          id: "inner",
          labelKey: "About",
          icon,
          children: [{ kind: "screen", id: "/deep", labelKey: "New item", icon, to: "/deep" }],
        },
      ],
    },
  ];

  it("opens every folder above a nested screen, and nests each level's rows as a list in its item", () => {
    renderAt("/deep", tree);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(folder("About")).toHaveAttribute("aria-expanded", "true");
    const row = link("New item")!;
    expect(row).toHaveAttribute("aria-current", "page");
    // ul > li > ul > li > ul > li > a
    expect(row.closest("li")?.parentElement?.closest("li")?.parentElement?.closest("li")).not.toBeNull();
  });

  it("closes a folder's descendants with it", async () => {
    const user = userEvent.setup();
    renderAt("/deep", tree);
    await user.click(folder("Examples"));
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
    await user.click(folder("Examples"));
    expect(folder("About")).toHaveAttribute("aria-expanded", "false");
  });

  it("with expandAll, opens every folder and toggles each on its own", async () => {
    const user = userEvent.setup();
    renderAt("/nowhere", tree, undefined, true);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(folder("About")).toHaveAttribute("aria-expanded", "true");
    expect(link("New item")).toHaveAttribute("href", "/deep");
    await user.click(folder("About"));
    expect(folder("About")).toHaveAttribute("aria-expanded", "false");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
  });
});
