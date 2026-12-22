import { describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations, PAGE_STRUCTURE_RULES } from "../../../test/axe";
import { exampleFiles } from "../../../test/exampleFiles";
import { appRoutes } from "../../../routes";
import { fakeEditorOf, fakeMonaco } from "../../../test/fakeMonacoHost";
import { renderApp } from "../../../test/renderApp";
import { myProjectsSpace, resetMyProjects } from "../projects/myProjects";
import { memorySpaceBackend } from "../projects/spaceBackend";
import { SHIPPED_PROJECTS } from "../projects/shipped";
import { SNAPSHOT_STORAGE_KEY } from "./storage";

// jsdom can't run Monaco: the Code tab's editor is its stand-in, a textbox over the same models (`fakeMonacoHost.ts`).
vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));

const STARTER = exampleFiles("basics/starter")["main.ts"];
const STARTER_TITLE = "Starter: states, a guard, a parent";
/** A reader's machine from before EVENTS.USER became EVENTS.EXTERNAL. */
const OLD_NAMESPACE = `import { createMachine } from "xstate";
export const machine = createMachine({
  id: "old",
  initial: "planned",
  states: {
    planned: { on: { "EVENTS.USER.APPROVE": "approved", "EVENTS.FACTS.UPDATE": "approved" } },
    approved: {},
  },
});
`;

/** Runtime v2 at `path` and `search`, once its lazy screen is in. */
const openPage = async (search = "", path = "/") => {
  const view = renderApp(`${path}${search}`);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
  return view;
};

const controls = () => screen.getByRole("region", { name: "Controls" });
const sidebar = () => screen.getByRole("region", { name: "Controls sidebar" });
const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
const editor = (file = "main.ts") => screen.findByRole("textbox", { name: `The code of ${file}` });
const fileTabs = () => screen.getByRole("tablist", { name: "The project's open files" });
const tabNames = () => within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent);
const trail = () => screen.getByRole("navigation", { name: "Where the project is" });
/** The header's trail as read: its groups, then the project (the page's `h1`). */
const trailText = () => within(trail()).getAllByRole("listitem").map((item) => item.textContent);
const group = (name: string) => within(controls()).getByRole("group", { name });
const picker = () => within(sidebar()).getByRole("combobox", { name: "Actor" });
const state = () => screen.getByTestId("playground-tabs-state");

/** Type into the editor as the reader would: `text` at its end (or in place of everything). */
const typeInto = async (text: string, { file = "main.ts", replace = false } = {}) => {
  const fake = fakeEditorOf(await editor(file));
  act(() => fake.type(replace ? text : `${fake.text() ?? ""}${text}`));
};
/** The text of the file on screen, as the editor holds it. */
const editorText = async (file = "main.ts") => fakeEditorOf(await editor(file)).text();

/** Pick the actor whose option starts with `name`. */
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(picker());
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}`) }));
};

/** Clone the example on screen, wait for the clone's address (the same file), and return the clone's path (`starter`). */
const cloneIt = async (user: ReturnType<typeof userEvent.setup>, router: ReturnType<typeof renderApp>["router"]) => {
  await user.click(await screen.findByRole("button", { name: "Clone" }));
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/projects\/[a-z0-9-]+\//));
  // The clone's own controls: its files are in.
  await screen.findByRole("button", { name: "New file" });
  expect(screen.queryByTestId("project-read-only")).not.toBeInTheDocument();
  return router.state.location.pathname.split("/")[2];
};

/** The sidebar's link to the reader's own file `name` (the example's folder may still be closing beside it). */
const mine = (name: string) => within(nav()).queryAllByRole("link", { name }).find((link) => link.getAttribute("href")?.startsWith("/projects/"));

/** The project menu's entry `name`, picked. */
const fromMenu = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(await screen.findByRole("button", { name: "Project actions" }));
  await user.click(await screen.findByRole("menuitem", { name }));
};

/** A new file named `name`, made through its dialog. */
const newFile = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole("button", { name: "New file" }));
  await user.type(await screen.findByRole("textbox", { name: "File name" }), name);
  await user.click(screen.getByRole("button", { name: "Create" }));
};

describe("Runtime v2", () => {
  it("is the home page and its projects' addresses: names its page", () => {
    const route = appRoutes[0].children!.find((r) => r.children?.some((child) => child.index === true))!;
    expect(route.handle).toEqual({ title: "pages.machinesRuntimeV2" });
    expect(route.children!.map((child) => child.path ?? "index")).toEqual(["index", "examples/*", "projects/*", "local/*"]);
  });

  it("is still there at its old address, redirected home with its query", async () => {
    const { router } = await openPage("?tab=snapshot", "/machines/runtime-v2");
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toBe("?tab=snapshot");
    expect(screen.getByRole("tab", { name: "Snapshot" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on Runtime v2's example, read only, its entry's tab open, its controls grouped by namespace", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Draft: the station, gates and runs by request — xstate-online-editor"));
    const code = await editor();
    expect(code).toHaveTextContent("Runtime v2: Runtime v1's issue flow, reworked");
    expect(code).toHaveAttribute("aria-readonly", "true");
    expect(screen.getByTestId("project-read-only")).toHaveTextContent("A shipped example: read-only. Clone it to edit.");
    expect(screen.getByRole("button", { name: "Clone" })).toBeEnabled();
    expect(trailText()).toEqual(["Examples", "runtime-v2", "Draft: the station, gates and runs by request"]);
    // The entry's tab alone: a tab is a file opened, not every file of the project.
    expect(tabNames()).toEqual(["main.ts (entry)"]);
    expect(within(fileTabs()).getByRole("tab", { name: "main.ts (entry)" })).toHaveAttribute("aria-selected", "true");
    // No way to close the entry, and nothing a clone has.
    expect(screen.queryByRole("button", { name: "Close main.ts" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset changes" })).not.toBeInTheDocument();
    // The station was up at once: the issue has left connecting.
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    expect(picker()).toHaveTextContent("issue (root)");
    // The page's own sidebar is the controls alone; the projects are the shell's.
    expect(within(sidebar()).queryByRole("tree")).not.toBeInTheDocument();
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "Examples" })).toHaveAttribute("aria-expanded", "false");
    // No examples menu of the Code tab's own: the sidebar has them.
    expect(screen.queryByTestId("playground-examples")).not.toBeInTheDocument();

    expect(within(group("EVENTS.EXTERNAL")).getByRole("button", { name: "EXTERNAL.APPROVE" })).toBeEnabled();
    expect(within(controls()).queryByRole("group", { name: "EVENTS.AGENT" })).not.toBeInTheDocument();
    expect(within(controls()).getByRole("switch", { name: "Show internal events" })).not.toBeChecked();
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves the world from the station, and shows the internal events when asked", async () => {
    const user = userEvent.setup();
    await openPage();
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await user.click(within(group("EVENTS.EXTERNAL")).getByRole("button", { name: "EXTERNAL.APPROVE" }));
    expect(state()).toHaveTextContent('"start":"waiting"');
    await user.click(within(group("EVENTS.EXTERNAL")).getByRole("button", { name: "EXTERNAL.EXECUTE" }));
    expect(state()).toHaveTextContent("executing");

    await pickActor(user, "station");
    expect(state()).toHaveTextContent("ready");
    await user.click(within(group("EVENTS.SIM")).getByRole("button", { name: "SIM.RUN.FINISH" }));
    expect(picker()).toHaveTextContent("station");
    await pickActor(user, "issue");
    expect(state()).toHaveTextContent("qa");

    await user.click(within(controls()).getByRole("switch", { name: "Show internal events" }));
    const groups = within(screen.getByTestId("playground-tabs-events")).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("data-testid"))).toEqual([
      "playground-tabs-events-group-EVENTS.EXTERNAL",
      "playground-tabs-events-group-EVENTS.FACTS",
      "playground-tabs-events-group-EVENTS.AGENT",
    ]);
  });

  it("loads and runs a machine still written with EVENTS.USER, its events in an ordinary group", async () => {
    const user = userEvent.setup();
    resetMyProjects(memorySpaceBackend({ projects: { old: { meta: { title: "Old" }, files: { "main.ts": OLD_NAMESPACE } } } }));
    await openPage("", "/projects/old/main.ts");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    const groups = within(screen.getByTestId("playground-tabs-events")).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("data-testid"))).toEqual(["playground-tabs-events-group-EVENTS.FACTS", "playground-tabs-events-group-EVENTS.USER"]);
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" }));
    expect(state()).toHaveTextContent("approved");
  });

  it("saves the snapshot under its own key", async () => {
    const user = userEvent.setup();
    await openPage("?tab=snapshot");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await user.click(within(group("EVENTS.EXTERNAL")).getByRole("button", { name: "EXTERNAL.APPROVE" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ value: { approved: { start: "waiting" } } });
  });

  it("folds its sidebar to a rail with the controls alone", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(sidebar()).getByRole("button", { name: "Collapse the sidebar" }));
    expect(sidebar()).toHaveAttribute("data-collapsed");
    expect(within(sidebar()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual(["Actor", "Controls", "Expand the sidebar"]);
  });
});

describe("a shipped example's address", () => {
  it("opens that project at its entry, with a new session, the sidebar marking it, the page's query kept", async () => {
    await openPage("?tab=status", "/examples/basics/starter");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(screen.getByRole("tab", { name: "Status" })).toHaveAttribute("aria-selected", "true");
    expect(document.title).toBe(`${STARTER_TITLE} — xstate-online-editor`);
    expect(within(nav()).getByRole("link", { name: STARTER_TITLE })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "basics" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).not.toHaveAttribute("aria-current");
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves between projects by the sidebar's links and by Back and Forward, the page kept", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("", "/examples/basics/starter");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    await user.click(within(nav()).getByRole("button", { name: "runtime-v2" }));
    await user.click(within(nav()).getByRole("link", { name: "Draft: the station, gates and runs by request" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await router.navigate(-1);
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(within(nav()).getByRole("link", { name: STARTER_TITLE })).toHaveAttribute("aria-current", "page");
    await router.navigate(1);
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
  });

  it("opens a file in a tab of its own, the entry kept first; a tab closes back to its neighbour", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft/station.ts");
    expect(await editor("station.ts")).toHaveTextContent("The station (technique 2");
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "station.ts"]);
    expect(within(fileTabs()).getByRole("tab", { name: "station.ts" })).toHaveAttribute("aria-selected", "true");
    expect(within(nav()).getByRole("link", { name: "station.ts" })).toHaveAttribute("aria-current", "page");

    // From the sidebar: another file, a third tab.
    await user.click(within(nav()).getByRole("link", { name: "events.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/events.ts");
    expect(router.state.location.search).toBe("?tab=code");
    expect(await editor("events.ts")).toHaveTextContent("Events, by origin");
    await user.click(within(fileTabs()).getByRole("tab", { name: "station.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/station.ts");
    await user.click(screen.getByRole("button", { name: "Close station.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/main.ts");
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "events.ts"]);
    // The machine is the project's, whichever file is on screen.
    await user.click(screen.getByRole("tab", { name: "Status" }));
    expect(state()).toHaveTextContent("planned");
  });

  it("replaces an example's address from before projects by its project's, the rest kept", async () => {
    const { router } = await openPage("?tab=graph", "/examples/runtime-v2-draft");
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft"));
    expect(router.state.location.search).toBe("?tab=graph");
    expect(await within(nav()).findByRole("link", { name: "Draft: the station, gates and runs by request" })).toHaveAttribute("aria-current", "page");
  });

  it("goes back to the home page for a project it does not have, and to the entry for a file the project hasn't", async () => {
    const { router } = await openPage("?tab=graph", "/examples/no-such-example");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toBe("?tab=graph");
    await router.navigate("/examples/basics/starter/nothing.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/basics/starter"));
  });

  it("is read only in Hebrew too, its Clone named there", async () => {
    await i18n.changeLanguage("he");
    renderApp("/examples/basics/starter?tab=code");
    expect(await screen.findByRole("button", { name: "שכפול" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByTestId("project-read-only")).toHaveTextContent("דוגמה מובנית: לקריאה בלבד. שכפלו אותה כדי לערוך.");
    expect(await screen.findByRole("textbox", { name: "הקוד של main.ts" })).toHaveAttribute("aria-readonly", "true");
    // The trail in the reader's words, the title as written (the order mirrors with the page); the title is the h1 and
    // the page's title.
    const trail = screen.getByRole("navigation", { name: "איפה הפרויקט" });
    expect(within(trail).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["דוגמאות", "basics", "התחלה: מצבים, תנאי, מצב הורה"]);
    expect(screen.getByRole("heading", { level: 1, name: "התחלה: מצבים, תנאי, מצב הורה" })).toHaveAttribute("aria-current", "page");
    await waitFor(() => expect(document.title).toBe("התחלה: מצבים, תנאי, מצב הורה — xstate-online-editor"));
    expect(screen.getByRole("button", { name: "שכפלו אותה כדי להוסיף קבצים" })).toBeDisabled();
  });
});

describe("a clone", () => {
  it("is made by Clone as “<title> (yours)”, then “(yours 2)”, under My projects, opened at once and editable", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, router);
    expect(router.state.location.pathname).toBe(`/projects/${id}/main.ts`);
    expect(router.state.location.search).toBe("?tab=code");
    expect(trailText()).toEqual(["My projects", `${STARTER_TITLE} (yours)`]);
    expect(await editor()).not.toHaveAttribute("aria-readonly");
    expect(within(nav()).getByRole("button", { name: "My projects" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: `${STARTER_TITLE} (yours)` })).toHaveAttribute("href", `/projects/${id}?tab=code`);
    // Named after its example, its project.json its title and the example it came from.
    expect(id).toBe("starter");
    expect(myProjectsSpace().list()[0]).toMatchObject({ path: "starter", meta: { title: `${STARTER_TITLE} (yours)`, origin: "examples/basics/starter" }, files: { "main.ts": STARTER } });
    await expectNoAxeViolations(screen.getByRole("main"));

    await router.navigate("/examples/basics/starter?tab=code");
    await cloneIt(user, router);
    expect(myProjectsSpace().list().map((project) => [project.path, project.meta.title])).toEqual([
      ["starter", `${STARTER_TITLE} (yours)`],
      ["starter-2", `${STARTER_TITLE} (yours 2)`],
    ]);
  });

  it("saves an edit by itself a moment later, reloads the machine, and has it after a reload", async () => {
    const user = userEvent.setup();
    const first = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, first.router);
    await typeInto(STARTER.replace('initial: "Initial state"', 'initial: "Another state"'), { replace: true });
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saving…"));
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved"));
    expect(myProjectsSpace().get(id)?.files["main.ts"]).toContain('initial: "Another state"');
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeEnabled();
    // The machine reloaded: a new session, in the new initial state.
    await user.click(screen.getByRole("tab", { name: "Status" }));
    await waitFor(() => expect(state()).toHaveTextContent("Another state"));

    // A reload: the page anew at the clone's address, the store as the browser keeps it.
    first.unmount();
    await openPage("?tab=code", `/projects/${id}`);
    expect(await editorText()).toContain('initial: "Another state"');
  });

  it("adds, renames and deletes a file, never the entry, the sidebar following", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, router);

    await user.click(screen.getByRole("button", { name: "New file" }));
    const name = await screen.findByRole("textbox", { name: "File name" });
    await user.type(name, "main.ts");
    expect(screen.getByText("The project already has a file of that name.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    await user.clear(name);
    await user.type(name, "api.ts");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/api.ts`));
    expect(await editor("api.ts")).toHaveTextContent("");
    expect(myProjectsSpace().get(id)?.files).toEqual({ "main.ts": STARTER, "api.ts": "" });
    expect(within(nav()).getByRole("link", { name: "api.ts" })).toHaveAttribute("aria-current", "page");

    await fromMenu(user, "Rename api.ts");
    const renamed = await screen.findByRole("textbox", { name: "File name" });
    await user.clear(renamed);
    await user.type(renamed, "lib/gateway.ts");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/gateway.ts`));
    expect(Object.keys(myProjectsSpace().get(id)!.files)).toEqual(["main.ts", "lib/gateway.ts"]);
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "lib/gateway.ts"]);

    await fromMenu(user, "Delete lib/gateway.ts");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/main.ts`));
    expect(Object.keys(myProjectsSpace().get(id)!.files)).toEqual(["main.ts"]);
    expect(within(nav()).queryByRole("link", { name: "lib/gateway.ts" })).not.toBeInTheDocument();

    // The entry can be neither renamed nor deleted.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    expect(await screen.findByRole("menuitem", { name: "Rename main.ts" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("menuitem", { name: "Delete main.ts" })).toHaveAttribute("aria-disabled", "true");
  });

  it("shows an error in its file at its line, and opens that file there", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, router);
    await newFile(user, "bad.ts");
    await typeInto('export const ok = 1;\nthrow new Error("bad on purpose");\n', { file: "bad.ts" });
    await user.click(within(fileTabs()).getByRole("tab", { name: "main.ts (entry)" }));
    await typeInto(`import "./bad";\n${STARTER}`, { replace: true });

    const alert = await screen.findByTestId("playground-error");
    expect(alert).toHaveTextContent("bad on purpose");
    await user.click(within(alert).getByRole("button", { name: "bad.ts, line 2, column 7" }));
    expect(router.state.location.pathname).toBe(`/projects/${id}/bad.ts`);
  });

  it("brings back every file it was cloned from on Reset changes, asked first", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v1/draft");
    const id = await cloneIt(user, router);
    const origin = exampleFiles("runtime-v1/draft");
    expect(myProjectsSpace().get(id)?.files).toEqual(origin);
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeDisabled();

    // A file changed, one added, one deleted.
    await typeInto("\n// mine");
    await newFile(user, "extra.ts");
    await user.click(mine("scripts.ts")!);
    await fromMenu(user, "Delete scripts.ts");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(Object.keys(myProjectsSpace().get(id)!.files).sort()).toEqual(["agentSession.ts", "extra.ts", "main.ts", "permissions.ts", "types.ts"]));
    expect(myProjectsSpace().get(id)!.files["main.ts"]).toBe(`${origin["main.ts"]}\n// mine`);

    await user.click(screen.getByRole("button", { name: "Reset changes" }));
    const dialog = await screen.findByRole("dialog", { name: "Reset changes?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(myProjectsSpace().get(id)?.files["extra.ts"]).toBe("");
    await user.click(screen.getByRole("button", { name: "Reset changes" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Reset changes?" })).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(myProjectsSpace().get(id)?.files).toEqual(origin));
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeDisabled();
    expect(mine("scripts.ts")).toBeDefined();
    expect(mine("extra.ts")).toBeUndefined();
  });

  it("is renamed, and deleted when confirmed, back to the example it was cloned from", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, router);
    await fromMenu(user, "Rename project");
    const title = await screen.findByRole("textbox", { name: "Name" });
    await user.clear(title);
    expect(screen.getByRole("button", { name: "Rename" })).toBeDisabled();
    await user.type(title, "My machine");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    expect(within(nav()).getByRole("link", { name: "My machine" })).toHaveAttribute("href", `/projects/${id}?tab=code`);
    expect(within(trail()).getByRole("heading", { level: 1, name: "My machine" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("My machine — xstate-online-editor"));

    await fromMenu(user, "Delete project");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/basics/starter"));
    expect(myProjectsSpace().list()).toEqual([]);
    expect(within(nav()).queryByRole("link", { name: "My machine" })).not.toBeInTheDocument();
  });

  it("moves to a folder of My projects — its address with it, the file and tabs kept — then copies, and back to the top", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    const id = await cloneIt(user, router);
    await newFile(user, "lib/x");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/x.ts`));
    await fromMenu(user, "Move to folder");
    const field = await screen.findByRole("textbox", { name: "Folder" });
    expect(screen.getByRole("dialog")).toHaveTextContent("empty for the top of My projects");
    // Already at the top: nothing to move.
    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
    await user.type(field, "Team A");
    expect(screen.getByRole("dialog")).toHaveTextContent("Team A: each folder's name starts with a letter or a digit");
    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
    await user.clear(field);
    await user.type(field, "team / drafts");
    await user.click(screen.getByRole("button", { name: "Move" }));
    // Its path is its address: the page follows, at the same file, its tabs kept.
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team/drafts/starter/lib/x.ts"));
    expect(router.state.location.search).toBe("?tab=code");
    await waitFor(() => expect(tabNames()).toEqual(["main.ts (entry)", "lib/x.ts"]));
    expect(myProjectsSpace().get("starter")).toBeUndefined();
    expect(trailText()).toEqual(["My projects", "team", "drafts", "Starter: states, a guard, a parent (yours)"]);
    for (const name of ["My projects", "team", "drafts"]) expect(within(nav()).getByRole("button", { name })).toHaveAttribute("aria-expanded", "true");

    // A copy, in the same place: beside it, then opened.
    await fromMenu(user, "Copy to…");
    const copy = await screen.findByRole("dialog", { name: "Copy to where?" });
    // One place (no Local folder here): no choice of place, a folder only.
    expect(within(copy).queryByRole("radiogroup")).toBeNull();
    await user.type(within(copy).getByRole("textbox", { name: "Folder" }), "team/drafts");
    await user.click(within(copy).getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/team/drafts/starter-2/lib/x.ts"));
    expect(myProjectsSpace().get("team/drafts/starter-2")?.meta).toEqual(myProjectsSpace().get("team/drafts/starter")?.meta);
    await waitFor(() => expect(tabNames()).toEqual(["main.ts (entry)", "lib/x.ts"]));

    await fromMenu(user, "Move to folder");
    const again = await screen.findByRole("textbox", { name: "Folder" });
    expect(again).toHaveValue("team/drafts");
    await user.clear(again);
    await user.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/starter-2/lib/x.ts"));
    await waitFor(() => expect(trailText()).toEqual(["My projects", "Starter: states, a guard, a parent (yours)"]));
    // The folders it leaves stay: a folder is the reader's until deleted.
    expect(within(nav()).getByRole("button", { name: "team" })).toBeInTheDocument();
    // Move to another place is offered only when there is another.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    expect(screen.queryByRole("menuitem", { name: "Move to…" })).toBeNull();
    await user.keyboard("{Escape}");
  });

  it("follows the project on screen when a folder it is in is renamed in the sidebar", async () => {
    const user = userEvent.setup();
    resetMyProjects(memorySpaceBackend({ projects: { "team/mine": { meta: { title: "Mine" }, files: { "main.ts": STARTER, "a.ts": "" } } } }));
    const { router } = await openPage("?tab=code", "/projects/team/mine/a.ts");
    await editor("a.ts");
    await user.click(within(nav()).getByRole("button", { name: "Actions for team" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename folder" }));
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    await user.clear(name);
    await user.type(name, "crew");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/crew/mine/a.ts"));
    await waitFor(() => expect(tabNames()).toEqual(["main.ts (entry)", "a.ts"]));
  });

  it("opens a clone at its address from before paths (its old id), at the same file", async () => {
    resetMyProjects(memorySpaceBackend({ projects: { starter: { meta: { title: "Mine" }, files: { "main.ts": STARTER, "a.ts": "" } } }, aliases: { k3x9a1b2: "starter" } }));
    const { router } = await openPage("?tab=code", "/projects/k3x9a1b2/a.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/starter/a.ts"));
  });

  it("goes back to the home page for a project the reader has not", async () => {
    const { router } = await openPage("", "/projects/nothing/main.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});

describe("the Code tab's tabs", () => {
  it("opens a tab per file opened; the entry's has no ×, any other closes by its ×, Delete or a middle click", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft");
    await editor();
    expect(tabNames()).toEqual(["main.ts (entry)"]);
    expect(screen.queryByTestId("project-files-close-main.ts")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close main.ts" })).not.toBeInTheDocument();
    for (const file of ["station.ts", "events.ts", "ids.ts"]) await user.click(within(nav()).getByRole("link", { name: file }));
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts", "events.ts", "ids.ts"]);
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/ids.ts");

    // The ×, on the tab on screen: its neighbour takes over, at its address.
    await user.click(screen.getByTestId("project-files-close-ids.ts"));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/events.ts");
    expect(router.state.location.search).toBe("?tab=code");
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts", "events.ts"]);
    expect(within(fileTabs()).getByRole("tab", { name: "events.ts" })).toHaveAttribute("aria-selected", "true");
    expect(await editor("events.ts")).toBeInTheDocument();

    // Delete, on the tab with the focus: closed, the focus on the tab before it (now on screen).
    expect(within(fileTabs()).getByRole("tab", { name: "events.ts" })).toHaveAttribute("aria-keyshortcuts", "Delete");
    expect(within(fileTabs()).getByRole("tab", { name: "main.ts (entry)" })).not.toHaveAttribute("aria-keyshortcuts");
    within(fileTabs()).getByRole("tab", { name: "events.ts" }).focus();
    await user.keyboard("{Delete}");
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/station.ts");
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts"]);
    expect(within(fileTabs()).getByRole("tab", { name: "station.ts" })).toHaveFocus();
    // The entry's tab ignores it.
    await user.keyboard("{ArrowLeft}");
    expect(within(fileTabs()).getByRole("tab", { name: "main.ts (entry)" })).toHaveFocus();
    await user.keyboard("{Delete}");
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts"]);
    // The named Close, the Tab stop after the strip, for the file on screen: the focus back on the entry's tab.
    await user.click(within(fileTabs()).getByRole("tab", { name: "station.ts" }));
    await user.tab();
    expect(screen.getByRole("button", { name: "Close station.ts" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(tabNames()).toEqual(["main.ts (entry)"]);
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/main.ts");
    expect(within(fileTabs()).getByRole("tab", { name: "main.ts (entry)" })).toHaveFocus();
    await user.click(within(nav()).getByRole("link", { name: "station.ts" }));

    // A middle click: a tab not on screen closes, the address left where it is; the one on screen hands over.
    await user.click(within(nav()).getByRole("link", { name: "ids.ts" }));
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts", "ids.ts"]);
    await user.pointer({ keys: "[MouseMiddle]", target: within(fileTabs()).getByRole("tab", { name: "station.ts" }) });
    expect(tabNames()).toEqual(["main.ts (entry)", "ids.ts"]);
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/ids.ts");
    await user.pointer({ keys: "[MouseMiddle]", target: within(fileTabs()).getByRole("tab", { name: "ids.ts" }) });
    expect(tabNames()).toEqual(["main.ts (entry)"]);
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/main.ts");
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("offers New file on a clone, which makes the file (a .ts when it names no type) and opens it in a tab", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    // On an example the + is off, saying why, as the read-only line does; it opens nothing.
    const off = await screen.findByRole("button", { name: "Clone it to add files" });
    expect(off).toBeDisabled();
    expect(screen.queryByRole("button", { name: "New file" })).not.toBeInTheDocument();

    const id = await cloneIt(user, router);
    // One New file, at the end of the tabs: none of its own in the header any more.
    expect(screen.getAllByRole("button", { name: "New file" })).toHaveLength(1);
    await newFile(user, "lib/helpers");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/helpers.ts`));
    expect(Object.keys(myProjectsSpace().get(id)!.files)).toEqual(["main.ts", "lib/helpers.ts"]);
    expect(tabNames()).toEqual(["main.ts (entry)", "lib/helpers.ts"]);
    expect(within(fileTabs()).getByRole("tab", { name: "lib/helpers.ts" })).toHaveAttribute("aria-selected", "true");
    expect(trailText()).toEqual(["My projects", `${STARTER_TITLE} (yours)`]);
  });

  it("makes folders in a clone as on disk: kept empty, a new file put in one, deleted with what they hold", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    await waitFor(async () => expect(await editorText()).toBe(STARTER));
    const id = await cloneIt(user, router);
    const stored = () => myProjectsSpace().get(id)!;

    // A folder, its name a path: the folders on the way too, kept though empty, drawn in the sidebar.
    await fromMenu(user, "New folder");
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    expect(name).toHaveFocus();
    expect(screen.getByRole("dialog")).toHaveTextContent("Folders separated by / make the ones on the way too (lib/guards).");
    await user.type(name, "main.ts");
    expect(screen.getByRole("dialog")).toHaveTextContent("The project already has a folder or a file of that name.");
    await user.clear(name);
    await user.type(name, "lib/guards{Enter}");
    await waitFor(() => expect(stored().folders).toEqual(["lib/guards"]));
    expect(within(nav()).getByRole("button", { name: "lib" })).toBeInTheDocument();

    // A file in it: its folder picked in New file, its name a placeholder's shape.
    await user.click(screen.getByRole("button", { name: "New file" }));
    const fileName = await screen.findByRole("textbox", { name: "File name" });
    expect(fileName).toHaveAttribute("placeholder", "utils.ts");
    expect(screen.getByRole("dialog")).toHaveTextContent("A / in the name makes folders too (lib/utils.ts).");
    await user.click(screen.getByRole("combobox", { name: "Folder" }));
    await user.click(await screen.findByRole("option", { name: "lib/guards" }));
    await user.type(screen.getByRole("textbox", { name: "File name" }), "auth{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/guards/auth.ts`));
    expect(Object.keys(stored().files)).toEqual(["main.ts", "lib/guards/auth.ts"]);
    expect(stored().folders).toEqual([]);

    // Its file deleted: the folder stays, as on disk.
    await fromMenu(user, "Delete lib/guards/auth.ts");
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(Object.keys(stored().files)).toEqual(["main.ts"]));
    expect(stored().folders).toEqual(["lib/guards"]);

    // A folder deleted, with what it holds; said first.
    await fromMenu(user, "Delete folder…");
    const dialog = await screen.findByRole("dialog", { name: "Delete a folder of the project" });
    expect(within(dialog).getByTestId("project-delete-folder-message")).toHaveTextContent("lib is deleted: it holds no file.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(stored().folders).toEqual([]));
    expect(within(nav()).queryByRole("button", { name: "lib" })).toBeNull();
  });

  it("renames a folder of a clone where it is, its files, folders and tabs going with it", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    await waitFor(async () => expect(await editorText()).toBe(STARTER));
    const id = await cloneIt(user, router);
    const stored = () => myProjectsSpace().get(id)!;
    // No folder yet: nothing to rename.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    expect(await screen.findByRole("menuitem", { name: "Rename folder…" })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");

    // lib/guards/auth.ts on screen, and lib/docs kept empty.
    await fromMenu(user, "New folder");
    await user.type(await screen.findByRole("textbox", { name: "Folder name" }), "lib/docs{Enter}");
    await user.click(screen.getByRole("button", { name: "New file" }));
    await user.type(await screen.findByRole("textbox", { name: "File name" }), "lib/guards/auth{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/guards/auth.ts`));

    // The file on screen's folder first, its name filled in: Rename off until it changes.
    await fromMenu(user, "Rename folder…");
    const dialog = await screen.findByRole("dialog", { name: "Rename a folder of the project" });
    expect(within(dialog).getByRole("combobox", { name: "Folder" })).toHaveTextContent("lib/guards");
    const name = within(dialog).getByRole("textbox", { name: "New name" });
    expect(name).toHaveValue("guards");
    expect(name).toHaveFocus();
    expect(within(dialog).getByRole("button", { name: "Rename" })).toBeDisabled();
    // A name, not a path; never one taken there.
    await user.clear(name);
    await user.type(name, "a/b");
    expect(dialog).toHaveTextContent("A name, not a path: no “/” (renaming leaves the folder where it is).");
    await user.clear(name);
    await user.type(name, "docs");
    expect(dialog).toHaveTextContent("The project already has a folder or a file of that name.");

    // Another folder picked: its own name to start from; lib → src takes all it holds.
    await user.click(within(dialog).getByRole("combobox", { name: "Folder" }));
    await user.click(await screen.findByRole("option", { name: "lib" }));
    expect(within(dialog).getByRole("textbox", { name: "New name" })).toHaveValue("lib");
    await user.clear(within(dialog).getByRole("textbox", { name: "New name" }));
    await user.type(within(dialog).getByRole("textbox", { name: "New name" }), "src{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/src/guards/auth.ts`));
    expect(Object.keys(stored().files)).toEqual(["main.ts", "src/guards/auth.ts"]);
    expect(stored().folders).toEqual(["src/docs"]);
    expect(within(screen.getByRole("tablist", { name: "The project's open files" })).getByRole("tab", { selected: true })).toHaveTextContent("src/guards/auth.ts");
    expect(within(nav()).getByRole("button", { name: "src" })).toBeInTheDocument();
    expect(within(nav()).queryByRole("button", { name: "lib" })).toBeNull();
  });

  it("has no trail of its own: the file open is its selected tab", async () => {
    await openPage("?tab=code", "/examples/runtime-v2/draft/station.ts");
    await editor("station.ts");
    expect(within(screen.getByTestId("runtime-v2-panel-code")).queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByTestId("project-breadcrumbs-current")).not.toHaveTextContent("station.ts");
    expect(within(fileTabs()).getByRole("tab", { name: "station.ts" })).toHaveAttribute("aria-selected", "true");
  });

  it("draws a project in the sidebar as a folder, its entry as the file that runs", async () => {
    await openPage("", "/examples/runtime-v2/draft");
    const project = within(nav()).getByRole("link", { name: "Draft: the station, gates and runs by request" });
    expect(within(project).getByTestId("FolderRoundedIcon")).toBeInTheDocument();
    expect(within(project).queryByTestId("DataObjectRoundedIcon")).not.toBeInTheDocument();
    expect(within(within(nav()).getByRole("link", { name: "main.ts" })).getByTestId("EntryBadge")).toBeInTheDocument();
  });

  it("draws a file that defines a machine as a robot, saying which in its tooltip; the others as text, the entry as the entry", async () => {
    await openPage("", "/examples/runtime-v2/draft");
    const file = (name: string) => within(nav()).getByRole("link", { name });
    await waitFor(() => expect(within(file("station.ts")).getByTestId("SmartToyOutlinedIcon")).toBeInTheDocument());
    for (const name of ["agentSession.ts", "permissions.ts"]) expect(within(file(name)).getByTestId("SmartToyOutlinedIcon")).toBeInTheDocument();
    for (const name of ["events.ts", "ids.ts"]) {
      expect(within(file(name)).getByTestId("DescriptionOutlinedIcon")).toBeInTheDocument();
      expect(file(name)).not.toHaveAccessibleDescription();
    }
    // The entry: the same robot, with its badge; the other machine files have none.
    expect(within(file("main.ts")).getByTestId("SmartToyOutlinedIcon")).toBeInTheDocument();
    expect(within(file("main.ts")).getByTestId("EntryBadge")).toBeInTheDocument();
    expect(within(file("station.ts")).queryByTestId("EntryBadge")).not.toBeInTheDocument();
    // The name stays the path; the tooltip is its description.
    expect(file("station.ts")).toHaveAccessibleDescription("station.ts — defines a machine: station");
    expect(file("permissions.ts")).toHaveAccessibleDescription("permissions.ts — defines a machine: permissionBroker");
    expect(file("main.ts")).toHaveAccessibleDescription("main.ts — the entry, defines: machine");
    await expectNoAxeViolations(nav());
  });

  it("says it in Hebrew too", async () => {
    await i18n.changeLanguage("he");
    renderApp("/examples/runtime-v2/draft");
    const hebrewNav = await screen.findByRole("navigation", { name: "ניווט ראשי" });
    const file = (name: string) => within(hebrewNav).getByRole("link", { name });
    await waitFor(() => expect(file("station.ts")).toHaveAccessibleDescription("station.ts — מגדיר מכונה: station"));
    expect(file("main.ts")).toHaveAccessibleDescription("main.ts — קובץ הכניסה, מגדיר: machine");
  });

  it("takes the robot from a clone's file once an edit removes its machine, a moment after it is saved", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft/permissions.ts");
    await cloneIt(user, router);
    await waitFor(() => expect(within(mine("permissions.ts")!).getByTestId("SmartToyOutlinedIcon")).toBeInTheDocument());
    await typeInto("export const permissionBroker = null;\n", { file: "permissions.ts", replace: true });
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved"));
    await waitFor(() => expect(within(mine("permissions.ts")!).getByTestId("DescriptionOutlinedIcon")).toBeInTheDocument());
    expect(mine("permissions.ts")).not.toHaveAccessibleDescription();
    expect(within(mine("station.ts")!).getByTestId("SmartToyOutlinedIcon")).toBeInTheDocument();
  });
});

describe("the editor (Monaco, its stand-in here)", () => {
  it("opens the file go to definition leads to as a tab, at the definition's place", async () => {
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft");
    const main = fakeEditorOf(await editor());
    // `station` in main.ts → its declaration in station.ts.
    act(() => main.goToDefinition("station.ts", 35, 14));
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/runtime-v2/draft/station.ts"));
    expect(router.state.location.search).toBe("?tab=code");
    expect(tabNames()).toEqual(["main.ts (entry)", "station.ts"]);
    await waitFor(async () => expect(fakeEditorOf(await editor("station.ts")).revealed).toEqual({ path: "station.ts", line: 35, column: 14 }));
  });

  it("marks the loader's error in its file, and clears it once fixed", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/basics/starter");
    await cloneIt(user, router);
    await typeInto(`import { nothing } from "./missing";\n${STARTER}`, { replace: true });
    await waitFor(() => expect(fakeMonaco.marker).toMatchObject({ path: "main.ts", startLineNumber: 1, endLineNumber: 1 }));
    expect(fakeMonaco.marker?.message).toBe(screen.getByTestId("playground-error").querySelector("[dir=auto]")?.textContent);
    await typeInto(STARTER, { replace: true });
    await waitFor(() => expect(fakeMonaco.marker).toBeNull());
  });

  it("saves edits to several files at once (a rename across files), each kept", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft");
    const id = await cloneIt(user, router);
    const fake = fakeEditorOf(await editor());
    act(() => {
      fake.type(`${fake.text("station.ts")}\n// renamed`, "station.ts");
      fake.type(`${fake.text("main.ts")}\n// renamed`, "main.ts");
    });
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved"));
    const files = myProjectsSpace().get(id)!.files;
    expect(files["station.ts"]).toMatch(/\/\/ renamed$/);
    expect(files["main.ts"]).toMatch(/\/\/ renamed$/);
  });

  it("follows light and dark, a theme of the app's palette", async () => {
    const user = userEvent.setup();
    await openPage("?tab=code", "/examples/basics/starter");
    await editor();
    await waitFor(() => expect(fakeMonaco.theme?.base).toBe("vs"));
    const light = fakeMonaco.theme!.colors["editor.background"];
    await user.click(screen.getByRole("button", { name: "Toggle light and dark mode" }));
    await waitFor(() => expect(fakeMonaco.theme?.base).toBe("vs-dark"));
    expect(fakeMonaco.theme!.colors["editor.background"]).not.toBe(light);
  });
});

describe("the header", () => {
  it("is where the project is, the project its h1 (no file): an example's folder, another folder's, a clone's My projects", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/draft/station.ts");
    await editor("station.ts");
    const draft = "Draft: the station, gates and runs by request";
    expect(trailText()).toEqual(["Examples", "runtime-v2", draft]);
    // The place and each folder link to their page, the query kept; the project is where the reader is.
    expect(within(trail()).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Examples", "/examples?tab=code"],
      ["runtime-v2", "/examples/runtime-v2?tab=code"],
    ]);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent(draft);
    expect(h1).toHaveAttribute("aria-current", "page");
    expect(trail()).toContainElement(h1);
    // The one h1: the shell's hidden one stepped aside; the main landmark and the page's title say the project.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveAccessibleName(draft);
    await waitFor(() => expect(document.title).toBe(`${draft} — xstate-online-editor`));
    expect(screen.getByTestId("playground-compiled")).toHaveTextContent(/^TypeScript project: \d+ states$/);
    // No subtitle any more.
    expect(screen.queryByText(/The issue flow reworked/)).not.toBeInTheDocument();

    const orchestrator = SHIPPED_PROJECTS.find((project) => project.id.startsWith("orchestration/"))!;
    await router.navigate(`/examples/${orchestrator.id}?tab=code`);
    await waitFor(() => expect(trailText()).toEqual(["Examples", "orchestration", orchestrator.title.en]));
    expect(screen.getByRole("heading", { level: 1, name: orchestrator.title.en })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${orchestrator.title.en} — xstate-online-editor`));

    await router.navigate("/examples/basics/starter?tab=code");
    // Its files in (the trail knows the title before): Clone has something to copy.
    await waitFor(async () => expect(await editorText()).toBe(STARTER));
    await cloneIt(user, router);
    expect(trailText()).toEqual(["My projects", `${STARTER_TITLE} (yours)`]);
    expect(screen.getByRole("heading", { level: 1, name: `${STARTER_TITLE} (yours)` })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${STARTER_TITLE} (yours) — xstate-online-editor`));
    await expectNoAxeViolations(document.documentElement, { enable: PAGE_STRUCTURE_RULES });
  });
});

describe("the Actor select", () => {
  it("heads the sidebar, above the controls, not the tabs; it picks the actor the tabs show", async () => {
    const user = userEvent.setup();
    await openPage("?tab=status");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    expect(screen.getAllByRole("combobox", { name: "Actor" })).toHaveLength(1);
    expect(within(screen.getByTestId("runtime-v2-panes")).getAllByRole("tablist")[0]).toHaveAccessibleName("Runtime views");
    // First in the sidebar, before the Controls' section, its hint shorter.
    const first = within(sidebar()).getByTestId("playground-tabs-actor");
    expect(first.compareDocumentPosition(controls()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(first).getByText("The tabs and the controls show this actor.")).toBeInTheDocument();
    await pickActor(user, "station");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("ready");
  });

  it("names each actor's file: the project's file its machine was defined in", async () => {
    const user = userEvent.setup();
    await openPage("?tab=status");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await user.click(picker());
    const options = (await screen.findAllByRole("option")).map((option) => option.textContent);
    expect(options).toEqual(expect.arrayContaining([expect.stringMatching(/^issue \(root\)main\.ts · /), expect.stringMatching(/^stationstation\.ts · /), expect.stringMatching(/^permissionspermissionBroker · permissions\.ts · /)]));
    await user.keyboard("{Escape}");
  });

  it("is on the folded sidebar's rail, in a popover, and still switches the tabs' actor", async () => {
    const user = userEvent.setup();
    await openPage("?tab=status&examples=0");
    await waitFor(() => expect(screen.getByRole("tabpanel")).toHaveTextContent("planned"));
    expect(within(sidebar()).queryByRole("combobox", { name: "Actor" })).not.toBeInTheDocument();
    await user.click(within(sidebar()).getByRole("button", { name: "Actor" }));
    const popover = await screen.findByTestId("playground-tabs-rail-actor-popover");
    await user.click(within(popover).getByRole("combobox", { name: "Actor" }));
    await user.click(await screen.findByRole("option", { name: /^station/ }));
    await waitFor(() => expect(within(popover).getByRole("combobox", { name: "Actor" })).toHaveTextContent("station"));
    // The popover is modal: closed, the page is read again.
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("playground-tabs-rail-actor-popover")).not.toBeInTheDocument());
    expect(screen.getByRole("tabpanel")).toHaveTextContent("ready");
  });
});
