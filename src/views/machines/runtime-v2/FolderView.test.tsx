import { describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations, PAGE_STRUCTURE_RULES } from "../../../test/axe";
import { exampleFiles } from "../../../test/exampleFiles";
import { fakeLocalFolder } from "../../../test/fakeLocalFolder";
import { renderApp } from "../../../test/renderApp";
import { resetLocalFolder } from "../projects/localFolder";
import { myProjectsSpace, resetMyProjects } from "../projects/myProjects";
import { memorySpaceBackend } from "../projects/spaceBackend";

// jsdom can't run Monaco: a project opened from a card shows its stand-in (`fakeMonacoHost.ts`).
vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));

const STARTER = exampleFiles("basics/starter");
const STARTER_TITLE = "Starter: states, a guard, a parent";

/** A folder's page at `path`, once its lazy screen is in. */
const openFolder = async (path: string) => {
  const view = renderApp(path);
  await screen.findByTestId("folder-view", {}, { timeout: 10000 });
  return view;
};
const trail = () => screen.getByRole("navigation", { name: i18n.language === "he" ? "היכן התיקייה" : "Where the folder is" });
const trailText = () => within(trail()).getAllByRole("listitem").map((item) => item.textContent);
const section = (name: string) => screen.getByRole("region", { name });
/** The cards of a section, as their links' names and addresses. */
const cards = (name: string) =>
  within(section(name))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

const project = (title: string, files: Record<string, string> = { "main.ts": STARTER["main.ts"] }) => ({ meta: { title }, files });

describe("a folder's page", () => {
  it("is a place's top at its own address: its folders and projects as cards, its name the h1 and the page's title", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { "team/drafts/flow": project("Flow"), "team/order": project("Order"), solo: project("Solo") }, folders: ["archive"] }));
    await openFolder("/projects");
    // At the top, the place alone: the heading.
    expect(trailText()).toEqual(["My projects"]);
    expect(screen.getByRole("heading", { level: 1, name: "My projects" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(document.title).toBe("My projects — xstate-online-editor"));
    expect(cards("Folders")).toEqual(["/projects/archive", "/projects/team"]);
    expect(within(screen.getByTestId("folder-card-team")).getByRole("link")).toHaveTextContent("team1 folder · 2 projects");
    expect(within(screen.getByTestId("folder-card-archive")).getByRole("link")).toHaveTextContent("archiveEmpty");
    expect(cards("Projects")).toEqual(["/projects/solo"]);
    // Its map, drawn once the page is painted: the machine's tree, and how many states.
    await waitFor(() => expect(screen.getByTestId("project-card-preview-solo")).toHaveAttribute("data-preview", "ok"));
    expect(screen.getByTestId("project-card-map-solo")).toHaveAttribute("aria-hidden", "true");
    expect(within(screen.getByTestId("project-card-solo")).getByRole("link")).toHaveTextContent(/Solosolo · \d+ states/);
    await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
  });

  it("shows a glimpse of each folder, as a gallery an album: the first projects' maps, the last under +N past four", async () => {
    const many = Object.fromEntries(Array.from({ length: 7 }, (_, at) => [`seven/p${at}`, project(`P${at}`)]));
    resetMyProjects(memorySpaceBackend({ projects: { ...many, "three/a": project("A"), "three/deep/b": project("B"), "three/c": project("C") }, folders: ["empty"] }));
    await openFolder("/projects");
    const mosaic = (folder: string) => screen.getByTestId(`folder-card-mosaic-${folder}`);
    // Four tiles, the fourth dimmed under the rest's count; a picture only, the card's words say how much.
    expect(mosaic("seven")).toHaveAttribute("data-tiles", "4");
    expect(mosaic("seven")).toHaveAttribute("aria-hidden", "true");
    expect(within(mosaic("seven")).getByTestId("folder-tile-more")).toHaveTextContent("+3");
    expect(within(screen.getByTestId("folder-tile-seven/p3")).getByTestId("folder-tile-more")).toBeInTheDocument();
    expect(within(screen.getByTestId("folder-card-seven")).getByRole("link")).toHaveTextContent("seven7 projects");
    // Three, at any depth, by path: no count over any.
    expect(mosaic("three")).toHaveAttribute("data-tiles", "3");
    expect(within(mosaic("three")).queryByTestId("folder-tile-more")).toBeNull();
    expect(within(mosaic("three")).getByTestId("folder-tile-three/deep/b")).toBeInTheDocument();
    await waitFor(() => expect(within(mosaic("three")).getByTestId("folder-tile-map-three/a")).toBeInTheDocument());
    // None: the folder's icon.
    expect(mosaic("empty")).toHaveAttribute("data-tiles", "0");
  });

  it("goes down by a folder's card and up by the trail, the query kept; a project's card opens it", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { "team/drafts/flow": project("Flow"), "team/order": project("Order") } }));
    const user = userEvent.setup();
    const { router } = await openFolder("/projects?tab=map");
    await user.click(within(screen.getByTestId("folder-card-team")).getByRole("link"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team"));
    expect(router.state.location.search).toBe("?tab=map");
    expect(trailText()).toEqual(["My projects", "team"]);
    await user.click(within(screen.getByTestId("folder-card-team/drafts")).getByRole("link"));
    await waitFor(() => expect(trailText()).toEqual(["My projects", "team", "drafts"]));
    expect(within(trail()).getByRole("link", { name: "team" })).toHaveAttribute("href", "/projects/team?tab=map");
    await user.click(within(trail()).getByRole("link", { name: "team" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team"));
    // A project's card: its page, on the tab the address said.
    await user.click(within(screen.getByTestId("project-card-team/order")).getByRole("link"));
    await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
    expect(router.state.location.pathname).toBe("/projects/team/order");
    expect(screen.getByRole("tab", { name: "Map" })).toHaveAttribute("aria-selected", "true");
    // Its trail goes back up.
    const projectTrail = screen.getByRole("navigation", { name: "Where the project is" });
    await user.click(within(projectTrail).getByRole("link", { name: "team" }));
    await screen.findByTestId("folder-view");
    expect(router.state.location.pathname).toBe("/projects/team");
  });

  it("makes a folder in the folder on screen, its name a path; the cards' ⋮ rename, move and delete", async () => {
    const backend = memorySpaceBackend({ projects: { "team/order": project("Order") } });
    resetMyProjects(backend);
    const user = userEvent.setup();
    const { router } = await openFolder("/projects/team");
    await user.click(screen.getByRole("button", { name: "New folder" }));
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    expect(name).toHaveFocus();
    // Enter confirms, as the button does.
    await user.type(name, "notes/old{Enter}");
    await waitFor(() => expect(cards("Folders")).toEqual(["/projects/team/notes"]));
    expect(myProjectsSpace().snapshot().folders).toContain("team/notes/old");
    expect(within(screen.getByTestId("folder-card-team/notes")).getByRole("link")).toHaveTextContent("notes1 folder");

    await user.click(screen.getByRole("button", { name: "Actions for notes" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename folder" }));
    const renamed = await screen.findByRole("textbox", { name: "Folder name" });
    await user.clear(renamed);
    await user.type(renamed, "ideas{Enter}");
    await waitFor(() => expect(cards("Folders")).toEqual(["/projects/team/ideas"]));

    await user.click(screen.getByRole("button", { name: "Actions for ideas" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete folder" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Delete ideas?" })).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Folders" })).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/projects/team");
  });

  it("follows the folder on screen renamed elsewhere, and goes up when it is deleted", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { "team/drafts/flow": project("Flow") } }));
    const { router } = await openFolder("/projects/team/drafts");
    await act(() => myProjectsSpace().move("team", "crew"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/crew/drafts"));
    expect(trailText()).toEqual(["My projects", "crew", "drafts"]);
    await act(() => myProjectsSpace().remove("crew/drafts"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/crew"));
    expect(screen.getByTestId("folder-view-empty")).toHaveTextContent("Nothing in this folder yet: make a folder, or clone an example into it.");
  });

  it("shows the examples' folders read only: no New folder, no ⋮; an example's card opens it", async () => {
    const user = userEvent.setup();
    const { router } = await openFolder("/examples/basics");
    expect(trailText()).toEqual(["Examples", "basics"]);
    expect(screen.queryByRole("button", { name: "New folder" })).not.toBeInTheDocument();
    expect(cards("Projects")).toEqual(["/examples/basics/starter"]);
    await waitFor(() => expect(screen.getByTestId("project-card-preview-basics/starter")).toHaveAttribute("data-preview", "ok"));
    await user.click(within(trail()).getByRole("link", { name: "Examples" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples"));
    expect(within(screen.getByRole("main")).queryByRole("button", { name: /^Actions for/ })).not.toBeInTheDocument();
    expect(cards("Folders")).toContain("/examples/basics");
    await user.click(within(screen.getByTestId("folder-card-basics")).getByRole("link"));
    await user.click(within(await screen.findByTestId("project-card-basics/starter")).getByRole("link"));
    await screen.findByRole("heading", { level: 1, name: STARTER_TITLE }, { timeout: 10000 });
  });

  it("says a project's code that doesn't compile, on its card", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { broken: project("Broken", { "main.ts": "export default 42 +" }) } }));
    await openFolder("/projects");
    await waitFor(() => expect(screen.getByTestId("project-card-preview-broken")).toHaveAttribute("data-preview", "error"));
    expect(screen.getByTestId("project-card-preview-broken")).toHaveTextContent("Its code doesn't compile.");
  });

  it("is the Local folder's too, and says when its server isn't answering", async () => {
    const local = fakeLocalFolder({ projects: { "team/flow": { title: "Flow", files: { "main.ts": STARTER["main.ts"] } } } });
    resetLocalFolder(local.store);
    await openFolder("/local");
    await waitFor(() => expect(cards("Folders")).toEqual(["/local/team"]));
    expect(screen.getByRole("button", { name: "New folder" })).toBeInTheDocument();
    local.setDown(true);
    await act(() => local.store.refresh());
    expect(await screen.findByTestId("folder-view-unavailable")).toHaveTextContent("The local server isn't answering — is yarn local running?");
  });

  it("mirrors under Hebrew: its words translated, the folders' names as they are", async () => {
    await i18n.changeLanguage("he");
    resetMyProjects(memorySpaceBackend({ projects: { "team/a": project("A"), "team/b": project("B") } }));
    await openFolder("/projects/team");
    expect(trailText()).toEqual(["הפרויקטים שלי", "team"]);
    expect(screen.getByRole("button", { name: "תיקייה חדשה" })).toBeInTheDocument();
    expect(cards("פרויקטים")).toEqual(["/projects/team/a", "/projects/team/b"]);
    await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
  });
});
