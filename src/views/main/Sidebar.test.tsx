import { describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import { Link, MemoryRouter } from "react-router";

import i18n from "../../i18n";
import AppThemeWithLang from "../../theme/AppThemeWithLang";
import { expectNoAxeViolations } from "../../test/axe";
import { myProjectsSpace, resetMyProjects } from "../machines/projects/myProjects";
import { memorySpaceBackend } from "../machines/projects/spaceBackend";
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
  it("is Runtime v2, the home page, current there, then the Examples folder and My projects, shut", async () => {
    renderAt("/");
    expect(link("Runtime v2")).toHaveAttribute("href", "/");
    expect(link("Runtime v2")).toHaveAttribute("aria-current", "page");
    // The places: the examples, and the reader's own (with its ⋮ menu), shut while nothing of theirs is open.
    expect(within(nav()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
      "Examples",
      "My projects",
      "Actions for My projects",
    ]);
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "false");
    expect(folder("My projects")).toHaveAttribute("aria-expanded", "false");
    await expectNoAxeViolations(nav());
  });

  it("opens the Examples folder down to the project on screen and its files, marks them, and keeps the page's query in their links", async () => {
    const user = userEvent.setup();
    renderAt("/examples/basics/starter?tab=graph");
    expect(folder("Examples")).toHaveAttribute("aria-expanded", "true");
    expect(folder("basics")).toHaveAttribute("aria-expanded", "true");
    expect(folder("runtime-v1")).toHaveAttribute("aria-expanded", "false");
    // The project is a destination folder: its name opens it (its entry), its chevron opens its files.
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("aria-current", "page");
    expect(link("Starter: states, a guard, a parent")).toHaveAttribute("href", "/examples/basics/starter?tab=graph");
    expect(folder("Close Starter: states, a guard, a parent")).toHaveAttribute("aria-expanded", "true");
    expect(link("main.ts")).toHaveAttribute("href", "/examples/basics/starter/main.ts?tab=graph");
    // A project is marked as one (it holds project.json): its folder icon has a badge.
    expect(within(link("Starter: states, a guard, a parent")!).getByTestId("ProjectBadge")).toBeInTheDocument();
    expect(within(folder("basics")).queryByTestId("ProjectBadge")).toBeNull();
    // The examples are read only: no ⋮ on their folders.
    expect(within(nav()).queryByRole("button", { name: "Actions for basics" })).toBeNull();
    expect(link("Runtime v2")).toHaveAttribute("href", "/");
    await user.click(folder("runtime-v2"));
    expect(link("Draft: the station, gates and runs by request")).toHaveAttribute("href", "/examples/runtime-v2/draft?tab=graph");
    await expectNoAxeViolations(nav());
  });

  it("marks a project's file on screen, the chain down to it open", () => {
    renderAt("/examples/runtime-v2/draft/station.ts");
    expect(folder("runtime-v2")).toHaveAttribute("aria-expanded", "true");
    expect(link("station.ts")).toHaveAttribute("aria-current", "page");
    expect(link("main.ts")).toHaveAttribute("href", "/examples/runtime-v2/draft/main.ts");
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

  it("holds the reader's projects in My projects, live: one made, renamed, given a file in a folder of its own, deleted", async () => {
    renderAt("/");
    const user = userEvent.setup();
    await user.click(folder("My projects"));
    expect(await within(nav()).findByRole("status")).toHaveTextContent("No project yet: clone an example into it.");
    const space = myProjectsSpace();
    await act(() => space.createProject("", "starter", { meta: { title: "Starter (yours)" }, files: { "main.ts": "" } }));
    expect(within(nav()).queryByRole("status")).toBeNull();
    await act(() => space.update("starter", { meta: { title: "Mine" }, files: { "main.ts": "", "lib/utils.ts": "" } }));
    expect(link("Mine")).toHaveAttribute("href", "/projects/starter");
    await user.click(folder("Open Mine"));
    // A file in a folder of the project's is drawn in that folder, by its name.
    expect(within(nav()).queryByRole("link", { name: "lib/utils.ts" })).not.toBeInTheDocument();
    await user.click(folder("lib"));
    expect(link("utils.ts")).toHaveAttribute("href", "/projects/starter/lib/utils.ts");
    await act(() => space.remove("starter"));
    expect(link("Mine")).toBeNull();
  });

  it("draws the reader's folders — empty ones too — nested, before the projects, and manages them from their ⋮ menu", async () => {
    const backend = memorySpaceBackend({ projects: { "team/drafts/mine": { meta: { title: "Mine" }, files: { "main.ts": "" } }, other: { meta: { title: "Other" }, files: { "main.ts": "" } } } });
    resetMyProjects(backend);
    renderAt("/");
    const user = userEvent.setup();
    await user.click(folder("My projects"));
    await within(nav()).findByRole("button", { name: "team" });
    expect(link("Mine")).toBeNull();
    expect(link("Other")).toHaveAttribute("href", "/projects/other");

    // New folder, at the top.
    await user.click(folder("Actions for My projects"));
    await user.click(await screen.findByRole("menuitem", { name: "New folder" }));
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    await user.type(name, "Bad Name");
    expect(screen.getByRole("dialog")).toHaveTextContent("Bad Name: each folder's name starts with a letter or a digit");
    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    await user.clear(name);
    await user.type(name, "team");
    expect(screen.getByRole("dialog")).toHaveTextContent("team: something of that name is there already.");
    await user.clear(name);
    await user.type(name, "archive");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(await within(nav()).findByRole("button", { name: "archive" })).toBeInTheDocument();
    expect(backend.state.entries.get("archive")).toEqual({ path: "archive", kind: "folder" });

    // New folder in a folder, its name a path: the folders on the way are made too, never inside a project; the
    // field is focused as the dialog opens.
    await user.click(folder("Actions for team"));
    await user.click(await screen.findByRole("menuitem", { name: "New folder" }));
    const nested = await screen.findByRole("textbox", { name: "Folder name" });
    expect(nested).toHaveFocus();
    expect(screen.getByRole("dialog")).toHaveTextContent("Folders separated by / make the ones on the way too (team/drafts).");
    await user.type(nested, "drafts/mine/x");
    expect(screen.getByRole("dialog")).toHaveTextContent("inside a project");
    await user.clear(nested);
    await user.type(nested, "notes/old");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await vi.waitFor(() => expect(myProjectsSpace().snapshot().folders).toContain("team/notes/old"));
    expect(myProjectsSpace().snapshot().folders).toContain("team/notes");

    // Rename a folder: the projects in it go with it.
    await user.click(folder("Actions for team"));
    await user.click(await screen.findByRole("menuitem", { name: "Rename folder" }));
    const renamed = await screen.findByRole("textbox", { name: "Folder name" });
    await user.clear(renamed);
    await user.type(renamed, "crew");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await within(nav()).findByRole("button", { name: "crew" });
    expect(myProjectsSpace().get("crew/drafts/mine")).toBeDefined();

    // Move it into another folder.
    await user.click(folder("Actions for crew"));
    await user.click(await screen.findByRole("menuitem", { name: "Move folder" }));
    const into = await screen.findByRole("textbox", { name: "Into folder" });
    await user.type(into, "crew/x");
    expect(screen.getByRole("dialog")).toHaveTextContent("a folder can't go into itself.");
    await user.clear(into);
    await user.type(into, "archive");
    await user.click(screen.getByRole("button", { name: "Move" }));
    await vi.waitFor(() => expect(myProjectsSpace().get("archive/crew/drafts/mine")).toBeDefined());

    // Delete it, with the project in it: the dialog says how much goes.
    await user.click(folder("archive"));
    await user.click(folder("Actions for crew"));
    await user.click(await screen.findByRole("menuitem", { name: "Delete folder" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete crew?" });
    expect(dialog).toHaveTextContent("The folder and the project in it are deleted from this browser.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(myProjectsSpace().list().map((project) => project.path)).toEqual(["other"]));
    expect(myProjectsSpace().snapshot().folders).toEqual(["archive"]);
    await expectNoAxeViolations(nav());
  });

  it("opens the chain down to a project of the reader's once the projects are in (a reload at its address)", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { "team/mine": { meta: { title: "Mine" }, files: { "main.ts": "" } } } }));
    renderAt("/projects/team/mine/main.ts");
    expect(folder("My projects")).toHaveAttribute("aria-expanded", "false");
    await vi.waitFor(() => expect(folder("My projects")).toHaveAttribute("aria-expanded", "true"));
    expect(folder("team")).toHaveAttribute("aria-expanded", "true");
    expect(link("main.ts")).toHaveAttribute("aria-current", "page");
  });

  it("names the examples' folders as they are in Hebrew, and mirrors with the page", async () => {
    await i18n.changeLanguage("he");
    renderAt("/examples/basics/starter");
    const hebrewNav = screen.getByRole("navigation", { name: "ניווט ראשי" });
    expect(within(hebrewNav).getByRole("button", { name: "דוגמאות" })).toHaveAttribute("aria-expanded", "true");
    expect(within(hebrewNav).getByRole("button", { name: "basics" })).toHaveAttribute("aria-expanded", "true");
    expect(within(hebrewNav).getByRole("button", { name: "פעולות על הפרויקטים שלי" })).toBeInTheDocument();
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
