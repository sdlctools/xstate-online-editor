import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import { createMemoryRouter, MemoryRouter, RouterProvider, type RouteObject } from "react-router";

import AppThemeWithLang from "../../theme/AppThemeWithLang";
import { expectNoAxeViolations } from "../../test/axe";
import { appRoutes } from "../../routes";
import { renderApp } from "../../test/renderApp";
import { stubNarrowViewport } from "../../test/viewport";
import SideBar from "./Sidebar";
import type { NavTreeNode } from "./navTree";
import { SIDEBAR_STORAGE_KEY } from "./sidebarState";

const container = () => screen.getByTestId("layout-sidebar-container");
const isCollapsed = () => container().hasAttribute("data-collapsed");
const nav = () => screen.getByRole("navigation", { name: "Main navigation" });

/* A tree of its own for the rail (`tree` is injectable): a folder, a destination folder and a screen. */
const icon = FolderRoundedIcon;
const screenNode = (to: string, labelKey: string): NavTreeNode => ({ kind: "screen", id: to, labelKey, icon, to });
const fixture: NavTreeNode[] = [
  { kind: "folder", id: "examples", labelKey: "Examples", icon, children: [screenNode("/items", "Items"), screenNode("/items/new", "New item")] },
  {
    kind: "folder",
    id: "docs",
    labelKey: "Docs",
    icon,
    keepFolder: true,
    to: "/docs",
    children: [{ kind: "folder", id: "docs/guides", labelKey: "Guides", icon, keepFolder: true, to: "/docs/guides", children: [screenNode("/docs/guides/one", "First steps")] }],
  },
  screenNode("/about", "About"),
];

describe("the collapsed sidebar", () => {
  const renderRail = (path: string, tree?: NavTreeNode[]) =>
    render(
      <AppThemeWithLang>
        <MemoryRouter initialEntries={[path]}>
          <SideBar collapsed tree={tree} />
        </MemoryRouter>
      </AppThemeWithLang>,
    );

  it("is a rail of the top level's icons, each named: the shipped ones, Runtime v2 and the Examples folder's menu", async () => {
    renderRail("/examples/starter/main.ts?tab=graph");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).toHaveAttribute("href", "/");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).not.toHaveAttribute("aria-current");
    const examples = within(nav()).getByRole("button", { name: "Examples" });
    expect(examples).toHaveClass("Mui-selected");
    // No words on the rail: the names are the controls' accessible names.
    expect(nav()).toHaveTextContent("");
    // Rendered on its own (the drawer's way), the sidebar has no collapse control.
    expect(screen.queryByTestId("layout-nav-toggle")).toBeNull();
    await expectNoAxeViolations(nav());
    // The folder's menu: every example's file by its folders, the one on screen current, the page's query kept.
    await userEvent.click(examples);
    const menu = screen.getByTestId("layout-sidebar-rail-menu-examples");
    const starter = within(menu).getByRole("menuitem", { name: "Basics / Starter: states, a guard, a parent / main.ts" });
    expect(starter).toHaveAttribute("href", "/examples/starter/main.ts?tab=graph");
    expect(starter).toHaveAttribute("aria-current", "page");
    expect(within(menu).getAllByRole("menuitem")[0]).toHaveAccessibleName("Runtime v2 / Draft: the station, gates and runs by request / main.ts");
  });

  it("opens a destination folder as a menu that starts with its own page, then every screen by its folders", async () => {
    renderRail("/docs/guides", fixture);
    const docs = within(nav()).getByRole("button", { name: "Docs" });
    expect(docs).toHaveClass("Mui-selected");
    await userEvent.click(docs);
    const menu = screen.getByTestId("layout-sidebar-rail-menu-docs");
    const items = within(menu).getAllByRole("menuitem");
    expect(items[0]).toHaveAccessibleName("Docs");
    expect(items[0]).toHaveAttribute("href", "/docs");
    expect(within(menu).getByRole("menuitem", { name: "Guides / First steps" })).toHaveAttribute("href", "/docs/guides/one");
  });

  it("marks the current screen, and the folder holding it", () => {
    renderRail("/about", fixture);
    expect(within(nav()).getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "Examples" })).not.toHaveClass("Mui-selected");
  });

  it("opens a folder as a menu of its screens", async () => {
    renderRail("/items/new", fixture);
    const folder = within(nav()).getByRole("button", { name: "Examples" });
    expect(folder).toHaveClass("Mui-selected");
    await userEvent.click(folder);
    const menu = screen.getByTestId("layout-sidebar-rail-menu-examples");
    expect(within(menu).getByRole("menuitem", { name: "Items" })).toHaveAttribute("href", "/items");
    expect(within(menu).getByRole("menuitem", { name: "New item" })).toHaveAttribute("aria-current", "page");
  });
});

describe("collapsing the sidebar", () => {
  it("is the sidebar's last row: a rail, and back", async () => {
    renderApp("/settings/appearance");
    expect(isCollapsed()).toBe(false);
    const toggle = screen.getByRole("button", { name: "Collapse navigation" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(toggle);
    expect(isCollapsed()).toBe(true);
    expect(nav()).toHaveTextContent("");
    await userEvent.click(screen.getByRole("button", { name: "Expand navigation" }));
    expect(isCollapsed()).toBe(false);
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).toHaveTextContent("Runtime v2");
  });

  it("is remembered for the next visit", async () => {
    const first = renderApp("/settings/appearance");
    await userEvent.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBe("collapsed");
    first.unmount();
    renderApp("/no/such/page");
    expect(isCollapsed()).toBe(true);
  });

  it("navigates from the rail and stays collapsed", async () => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, "collapsed");
    const { router } = renderApp("/settings/appearance");
    await userEvent.click(within(nav()).getByRole("link", { name: "Runtime v2" }));
    // Runtime v2 is a lazy route: the router moves once its screen is in.
    await waitFor(() => expect(router.state.location.pathname).toBe("/"), { timeout: 10000 });
    expect(isCollapsed()).toBe(true);
  });

  it("has no toggle under the breakpoint, where the sidebar is a drawer, whole", async () => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, "collapsed");
    stubNarrowViewport();
    renderApp("/settings/appearance");
    expect(screen.queryByTestId("layout-nav-toggle")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(within(screen.getByTestId("layout-nav-drawer")).getByRole("link", { name: "Runtime v2" })).toHaveTextContent("Runtime v2");
  });
});

const findExpand = () => screen.findByRole("button", { name: "Expand navigation" });

describe("settings", () => {
  it("is an icon in the header, not a sidebar entry", async () => {
    const { router } = renderApp("/no/such/page");
    expect(within(nav()).queryByText("Settings")).toBeNull();
    await userEvent.click(within(screen.getByRole("banner")).getByRole("link", { name: "Settings" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/settings/appearance");
  });
});

/*
  No shipped screen asks for the rail since Runtime v2's examples moved into the sidebar: the app's routes, plus a
  screen of the test's own that asks for it (`handle.sidebar: "collapsed"`), named apart from Settings.
*/
const renderRoomy = (path: string) => {
  const roomy: RouteObject = { path: "/roomy", element: <p>Roomy</p>, handle: { title: "pages.notFound", sidebar: "collapsed" } };
  const routes: RouteObject[] = appRoutes.map((shell) => ({ ...shell, children: [roomy, ...(shell.children ?? [])] }) as RouteObject);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppThemeWithLang>
      <RouterProvider router={router} />
    </AppThemeWithLang>,
  );
  return { router };
};

describe("a screen that asks for the collapsed sidebar", () => {
  it("is not Runtime v2 any more: its sidebar holds the examples, so it opens as the reader likes it", async () => {
    renderApp("/");
    expect(await screen.findByRole("button", { name: "Collapse navigation" })).toBeInTheDocument();
    expect(isCollapsed()).toBe(false);
  });

  it("opens with the rail, whatever the reader's choice, and does not change that choice", async () => {
    const { router } = renderRoomy("/roomy");
    expect(await findExpand()).toBeInTheDocument();
    expect(isCollapsed()).toBe(true);
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBeNull();
    // Leaving it gives the sidebar back as the reader likes it.
    await router.navigate("/settings/appearance");
    expect(await screen.findByRole("button", { name: "Collapse navigation" })).toBeInTheDocument();
    expect(isCollapsed()).toBe(false);
  });

  it("can be widened there, until the reader leaves it", async () => {
    const { router } = renderRoomy("/settings/appearance");
    await router.navigate("/roomy");
    await userEvent.click(await findExpand());
    expect(isCollapsed()).toBe(false);
    expect(localStorage.getItem(SIDEBAR_STORAGE_KEY)).toBeNull();
    await router.navigate("/settings/appearance");
    expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    await router.navigate("/roomy");
    expect(await findExpand()).toBeInTheDocument();
    expect(isCollapsed()).toBe(true);
  });
});
