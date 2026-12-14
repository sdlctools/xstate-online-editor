import { describe, expect, it } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import { Link, MemoryRouter } from "react-router";

import i18n from "../../i18n";
import AppThemeWithLang from "../../theme/AppThemeWithLang";
import { expectNoAxeViolations } from "../../test/axe";
import { projectStore, resetProjectStore } from "../machines/projects/myProjects";
import { memoryBackend } from "../machines/projects/projectStore";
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

  it("opens the Examples folder down to the project on screen and its files, marks them, and keeps the page's query in their links", async () => {
    const user = userEvent.setup();
    renderAt("/examples/starter?tab=graph");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Basics")).toHaveAttribute("aria-expanded", "true");
    expect(folder("Runtime v1")).toHaveAttribute("aria-expanded", "false");
    // The project is a destination folder: its name opens it (its entry), its chevron opens its files.
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("aria-current", "page");
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("href", "/examples/starter?tab=graph");
    expect(folder("Close Starter: states, a guard, a parent")).toHaveAttribute("aria-expanded", "true");
    expect(link("main.ts")).toHaveAttribute("href", "/examples/starter/main.ts?tab=graph");
    expect(link("Runtime v2")).not.toHaveAttribute("aria-current");
    // Runtime v2's own link is its example's entry, at the home page.
    expect(link("Runtime v2")).toHaveAttribute("href", "/");
    await user.click(folder("Runtime v2"));
    expect(link("Draft: the station, gates and runs by request")).toHaveAttribute("href", "/examples/runtime-v2?tab=graph");
    await expectNoAxeViolations(nav());
  });

  it("marks a project's file on screen, the chain down to it open", () => {
    renderAt("/examples/runtime-v2/station.ts");
    expect(folder("Runtime v2")).toHaveAttribute("aria-expanded", "true");
    expect(link("station.ts")).toHaveAttribute("aria-current", "page");
    expect(link("main.ts")).toHaveAttribute("href", "/examples/runtime-v2/main.ts");
    expect(link("Draft: the station, gates and runs by request")).not.toHaveAttribute("aria-current");
    expect(within(nav()).getAllByRole("link").map((a) => a.textContent).filter((name) => name?.endsWith(".ts"))).toEqual([
      "main.ts",
      "agentSession.ts",
      "events.ts",
      "ids.ts",
      "permissions.ts",
      "station.ts",
    ]);
  });

  it("holds My projects beside the examples once there is one, live: a clone added, renamed, given a file, deleted", async () => {
    renderAt("/");
    expect(within(nav()).queryByRole("button", { name: "My projects" })).not.toBeInTheDocument();
    const origin = { exampleId: "starter", files: { "main.ts": "// the starter" } };
    const made = await act(() => projectStore().create({ title: "Starter (yours)", files: origin.files, origin }));
    expect(within(nav()).getAllByRole("button").map((button) => button.textContent)).toEqual(["Examples", "My projects"]);
    await act(() => projectStore().update(made.id, { title: "Mine", files: { "main.ts": "", "lib/utils.ts": "" } }));
    const user = userEvent.setup();
    await user.click(folder("My projects"));
    expect(link("Mine")).toHaveAttribute("href", `/projects/${made.id}`);
    await user.click(folder("Open Mine"));
    // A file in a folder of the project's is drawn in that folder, by its name.
    expect(within(nav()).queryByRole("link", { name: "lib/utils.ts" })).not.toBeInTheDocument();
    await user.click(folder("lib"));
    expect(link("utils.ts")).toHaveAttribute("href", `/projects/${made.id}/lib/utils.ts`);
    await act(() => projectStore().remove(made.id));
    expect(within(nav()).queryByRole("button", { name: "My projects" })).not.toBeInTheDocument();
  });

  it("draws a clone moved into a folder in it, the folders nested, its address unchanged", async () => {
    renderAt("/");
    const origin = { exampleId: "starter", files: { "main.ts": "" } };
    const made = await act(() => projectStore().create({ title: "Mine", files: origin.files, origin }));
    const other = await act(() => projectStore().create({ title: "Other", files: origin.files, origin }));
    await act(() => projectStore().move(made.id, "team/drafts"));
    const user = userEvent.setup();
    await user.click(folder("My projects"));
    // The folders first, then the projects at the top.
    expect(link("Mine")).toBeNull();
    expect(link("Other")).toHaveAttribute("href", `/projects/${other.id}`);
    await user.click(folder("team"));
    await user.click(folder("drafts"));
    expect(link("Mine")).toHaveAttribute("href", `/projects/${made.id}`);
    // Back to the top: the folders it leaves empty are not drawn.
    await act(() => projectStore().move(made.id, ""));
    expect(within(nav()).queryByRole("button", { name: "team" })).not.toBeInTheDocument();
    expect(link("Mine")).toHaveAttribute("href", `/projects/${made.id}`);
  });

  it("opens the chain down to a project of the reader's once the projects are in (a reload at its address)", async () => {
    const origin = { exampleId: "starter", files: { "main.ts": "" } };
    const store = projectStore();
    const made = await store.create({ title: "Mine", files: origin.files, origin });
    // The store as a reload finds it: its list still to come when the sidebar first draws.
    resetProjectStore(memoryBackend([made]));
    renderAt(`/projects/${made.id}/main.ts`);
    expect(within(nav()).queryByRole("button", { name: "My projects" })).not.toBeInTheDocument();
    expect(await within(nav()).findByRole("button", { name: "My projects" })).toHaveAttribute("aria-expanded", "true");
    expect(link("main.ts")).toHaveAttribute("aria-current", "page");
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
