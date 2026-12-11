import { beforeAll, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorView } from "@codemirror/view";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { exampleFiles } from "../../../test/exampleFiles";
import { appRoutes } from "../../../routes";
import { renderApp } from "../../../test/renderApp";
import { LEGACY_CODE_STORAGE_KEY } from "../projects/migration";
import { myProjects, projectStore } from "../projects/myProjects";
import { SNAPSHOT_STORAGE_KEY } from "./storage";

// CodeMirror measures text ranges, which jsdom lays out no more than anything else.
beforeAll(() => {
  const empty = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = empty;
});

const STARTER = exampleFiles("starter")["main.ts"];
const STARTER_TITLE = "Starter: states, a guard, a parent";

/** Runtime v2 at `path` and `search`, once its lazy screen is in. */
const openPage = async (search = "", path = "/") => {
  const view = renderApp(`${path}${search}`);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
  expect(screen.getByRole("heading", { level: 1, name: "Runtime v2" })).toBeInTheDocument();
  return view;
};

const controls = () => screen.getByRole("region", { name: "Controls" });
const sidebar = () => screen.getByRole("region", { name: "Controls sidebar" });
const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
const editor = (file = "main.ts") => screen.findByRole("textbox", { name: `The code of ${file}` });
const fileTabs = () => screen.getByRole("tablist", { name: "The project's open files" });
const group = (name: string) => within(controls()).getByRole("group", { name });
const picker = () => screen.getByRole("combobox", { name: "Actor" });
const state = () => screen.getByTestId("playground-tabs-state");

/** Type into the editor as the reader would: `text` at its end (or in place of everything). */
const typeInto = async (text: string, { file = "main.ts", replace = false } = {}) => {
  const view = EditorView.findFromDOM(await editor(file))!;
  view.dispatch({ changes: replace ? { from: 0, to: view.state.doc.length, insert: text } : { from: view.state.doc.length, insert: text } });
};

/** Pick the actor whose option starts with `name`. */
const pickActor = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(picker());
  await user.click(await screen.findByRole("option", { name: new RegExp(`^${name}`) }));
};

/** Clone the example on screen, wait for the clone's address (the same file), and return the clone's id. */
const cloneIt = async (user: ReturnType<typeof userEvent.setup>, router: ReturnType<typeof renderApp>["router"]) => {
  await user.click(await screen.findByRole("button", { name: "Clone" }));
  await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/projects\/[a-z0-9]+\//));
  // The clone's own controls: its files are in.
  await screen.findByRole("button", { name: "New file" });
  expect(screen.queryByTestId("project-read-only")).not.toBeInTheDocument();
  return router.state.location.pathname.split("/")[2];
};

/** The sidebar's link to the reader's own file `name` (the example's folder may still be closing beside it). */
const mine = (name: string) => within(nav()).queryAllByRole("link", { name }).find((link) => link.getAttribute("href")?.startsWith("/projects/"));

/** The project menu's entry `name`, picked. */
const fromMenu = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole("button", { name: "Project actions" }));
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
    expect(route.children!.map((child) => child.path ?? "index")).toEqual(["index", "examples/:projectId/*", "projects/:projectId/*"]);
  });

  it("is still there at its old address, redirected home with its query", async () => {
    const { router } = await openPage("?tab=snapshot", "/machines/runtime-v2");
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.location.search).toBe("?tab=snapshot");
    expect(screen.getByRole("tab", { name: "Snapshot" })).toHaveAttribute("aria-selected", "true");
  });

  it("opens on Runtime v2's example, read only, its entry's tab open, its controls grouped by namespace", async () => {
    await openPage();
    await waitFor(() => expect(document.title).toBe("Runtime v2 — Settle"));
    const code = await editor();
    expect(code).toHaveTextContent("Runtime v2: Runtime v1's issue flow, reworked");
    expect(code).toHaveAttribute("aria-readonly", "true");
    expect(screen.getByTestId("project-read-only")).toHaveTextContent("A shipped example: read-only. Clone it to edit.");
    expect(screen.getByRole("button", { name: "Clone" })).toBeEnabled();
    expect(screen.getByTestId("project-title")).toHaveTextContent("Draft: the station, gates and runs by request");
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

    expect(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" })).toBeEnabled();
    expect(within(controls()).queryByRole("group", { name: "EVENTS.AGENT" })).not.toBeInTheDocument();
    expect(within(controls()).getByRole("switch", { name: "Show internal events" })).not.toBeChecked();
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves the world from the station, and shows the internal events when asked", async () => {
    const user = userEvent.setup();
    await openPage();
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" }));
    expect(state()).toHaveTextContent('"start":"waiting"');
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.EXECUTE" }));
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
      "playground-tabs-events-group-EVENTS.USER",
      "playground-tabs-events-group-EVENTS.FACTS",
      "playground-tabs-events-group-EVENTS.AGENT",
    ]);
  });

  it("saves the snapshot under its own key", async () => {
    const user = userEvent.setup();
    await openPage("?tab=snapshot");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await user.click(within(group("EVENTS.USER")).getByRole("button", { name: "USER.APPROVE" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY)!)).toMatchObject({ value: { approved: { start: "waiting" } } });
  });

  it("folds its sidebar to a rail with the controls alone", async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(within(sidebar()).getByRole("button", { name: "Collapse the sidebar" }));
    expect(sidebar()).toHaveAttribute("data-collapsed");
    expect(within(sidebar()).getAllByRole("button").map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual(["Controls", "Expand the sidebar"]);
  });
});

describe("a shipped example's address", () => {
  it("opens that project at its entry, with a new session, the sidebar marking it, the page's query kept", async () => {
    await openPage("?tab=status", "/examples/starter");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(screen.getByRole("tab", { name: "Status" })).toHaveAttribute("aria-selected", "true");
    expect(document.title).toBe("Runtime v2 — Settle");
    expect(within(nav()).getByRole("link", { name: STARTER_TITLE })).toHaveAttribute("aria-current", "page");
    expect(within(nav()).getByRole("button", { name: "Basics" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "Runtime v2" })).not.toHaveAttribute("aria-current");
    await expectNoAxeViolations(screen.getByRole("main"));
  });

  it("moves between projects by the sidebar's links and by Back and Forward, the page kept", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("", "/examples/starter");
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    await user.click(within(nav()).getByRole("button", { name: "Runtime v2" }));
    await user.click(within(nav()).getByRole("link", { name: "Draft: the station, gates and runs by request" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2");
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
    await router.navigate(-1);
    await waitFor(() => expect(state()).toHaveTextContent("Initial state"));
    expect(within(nav()).getByRole("link", { name: STARTER_TITLE })).toHaveAttribute("aria-current", "page");
    await router.navigate(1);
    await waitFor(() => expect(state()).toHaveTextContent("planned"));
  });

  it("opens a file in a tab of its own, the entry kept first; a tab closes back to its neighbour", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/runtime-v2/station.ts");
    expect(await editor("station.ts")).toHaveTextContent("The station (technique 2");
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "station.ts"]);
    expect(within(fileTabs()).getByRole("tab", { name: "station.ts" })).toHaveAttribute("aria-selected", "true");
    expect(within(nav()).getByRole("link", { name: "station.ts" })).toHaveAttribute("aria-current", "page");

    // From the sidebar: another file, a third tab.
    await user.click(within(nav()).getByRole("link", { name: "events.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/events.ts");
    expect(router.state.location.search).toBe("?tab=code");
    expect(await editor("events.ts")).toHaveTextContent("Events, by origin");
    await user.click(within(fileTabs()).getByRole("tab", { name: "station.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/station.ts");
    await user.click(screen.getByRole("button", { name: "Close station.ts" }));
    expect(router.state.location.pathname).toBe("/examples/runtime-v2/main.ts");
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "events.ts"]);
    // The machine is the project's, whichever file is on screen.
    await user.click(screen.getByRole("tab", { name: "Status" }));
    expect(state()).toHaveTextContent("planned");
  });

  it("replaces an example's address from before projects by its project's, the rest kept", async () => {
    const { router } = await openPage("?tab=graph", "/examples/runtime-v2-draft");
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/runtime-v2"));
    expect(router.state.location.search).toBe("?tab=graph");
    expect(await within(nav()).findByRole("link", { name: "Draft: the station, gates and runs by request" })).toHaveAttribute("aria-current", "page");
  });

  it("goes back to the home page for a project it does not have, and to the entry for a file the project hasn't", async () => {
    const { router } = await openPage("?tab=graph", "/examples/no-such-example");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toBe("?tab=graph");
    await router.navigate("/examples/starter/nothing.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/starter"));
  });

  it("is read only in Hebrew too, its Clone named there", async () => {
    await i18n.changeLanguage("he");
    renderApp("/examples/starter?tab=code");
    expect(await screen.findByRole("button", { name: "שכפול" }, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByTestId("project-read-only")).toHaveTextContent("דוגמה מובנית: לקריאה בלבד. שכפלו אותה כדי לערוך.");
    expect(await screen.findByRole("textbox", { name: "הקוד של main.ts" })).toHaveAttribute("aria-readonly", "true");
  });
});

describe("a clone", () => {
  it("is made by Clone as “<title> (yours)”, then “(yours 2)”, under My projects, opened at once and editable", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/starter");
    const id = await cloneIt(user, router);
    expect(router.state.location.pathname).toBe(`/projects/${id}/main.ts`);
    expect(router.state.location.search).toBe("?tab=code");
    expect(screen.getByTestId("project-title")).toHaveTextContent(`${STARTER_TITLE} (yours)`);
    expect(await editor()).not.toHaveAttribute("aria-readonly");
    expect(within(nav()).getByRole("button", { name: "My projects" })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: `${STARTER_TITLE} (yours)` })).toHaveAttribute("href", `/projects/${id}?tab=code`);
    expect(myProjects()[0]).toMatchObject({ id, title: `${STARTER_TITLE} (yours)`, files: { "main.ts": STARTER }, origin: { exampleId: "starter", files: { "main.ts": STARTER } } });
    await expectNoAxeViolations(screen.getByRole("main"));

    await router.navigate("/examples/starter?tab=code");
    await cloneIt(user, router);
    expect(myProjects().map((project) => project.title)).toEqual([`${STARTER_TITLE} (yours)`, `${STARTER_TITLE} (yours 2)`]);
  });

  it("saves an edit by itself a moment later, reloads the machine, and has it after a reload", async () => {
    const user = userEvent.setup();
    const first = await openPage("?tab=code", "/examples/starter");
    const id = await cloneIt(user, first.router);
    await typeInto(STARTER.replace('initial: "Initial state"', 'initial: "Another state"'), { replace: true });
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saving…"));
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved"));
    expect(projectStore().get(id)?.files["main.ts"]).toContain('initial: "Another state"');
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeEnabled();
    // The machine reloaded: a new session, in the new initial state.
    await user.click(screen.getByRole("tab", { name: "Status" }));
    await waitFor(() => expect(state()).toHaveTextContent("Another state"));

    // A reload: the page anew at the clone's address, the store as the browser keeps it.
    first.unmount();
    await openPage("?tab=code", `/projects/${id}`);
    // CodeMirror draws only the lines jsdom's "viewport" shows: its document is what it holds.
    expect(EditorView.findFromDOM(await editor())!.state.doc.toString()).toContain('initial: "Another state"');
  });

  it("adds, renames and deletes a file, never the entry, the sidebar following", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/starter");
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
    expect(projectStore().get(id)?.files).toEqual({ "main.ts": STARTER, "api.ts": "" });
    expect(within(nav()).getByRole("link", { name: "api.ts" })).toHaveAttribute("aria-current", "page");

    await fromMenu(user, "Rename api.ts");
    const renamed = await screen.findByRole("textbox", { name: "File name" });
    await user.clear(renamed);
    await user.type(renamed, "lib/gateway.ts");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/lib/gateway.ts`));
    expect(Object.keys(projectStore().get(id)!.files)).toEqual(["main.ts", "lib/gateway.ts"]);
    expect(within(fileTabs()).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["main.ts (entry)", "lib/gateway.ts"]);

    await fromMenu(user, "Delete lib/gateway.ts");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${id}/main.ts`));
    expect(Object.keys(projectStore().get(id)!.files)).toEqual(["main.ts"]);
    expect(within(nav()).queryByRole("link", { name: "lib/gateway.ts" })).not.toBeInTheDocument();

    // The entry can be neither renamed nor deleted.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    expect(await screen.findByRole("menuitem", { name: "Rename main.ts" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("menuitem", { name: "Delete main.ts" })).toHaveAttribute("aria-disabled", "true");
  });

  it("shows an error in its file at its line, and opens that file there", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/starter");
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
    const { router } = await openPage("?tab=code", "/examples/runtime-v1");
    const id = await cloneIt(user, router);
    const origin = exampleFiles("runtime-v1");
    expect(projectStore().get(id)?.files).toEqual(origin);
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeDisabled();

    // A file changed, one added, one deleted.
    await typeInto("\n// mine");
    await newFile(user, "extra.ts");
    await user.click(mine("scripts.ts")!);
    await fromMenu(user, "Delete scripts.ts");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(Object.keys(projectStore().get(id)!.files).sort()).toEqual(["agentSession.ts", "extra.ts", "main.ts", "permissions.ts", "types.ts"]));
    expect(projectStore().get(id)!.files["main.ts"]).toBe(`${origin["main.ts"]}\n// mine`);

    await user.click(screen.getByRole("button", { name: "Reset changes" }));
    const dialog = await screen.findByRole("dialog", { name: "Reset changes?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(projectStore().get(id)?.files["extra.ts"]).toBe("");
    await user.click(screen.getByRole("button", { name: "Reset changes" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Reset changes?" })).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(projectStore().get(id)?.files).toEqual(origin));
    expect(screen.getByRole("button", { name: "Reset changes" })).toBeDisabled();
    expect(mine("scripts.ts")).toBeDefined();
    expect(mine("extra.ts")).toBeUndefined();
  });

  it("is renamed, and deleted when confirmed, back to the example it was cloned from", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("?tab=code", "/examples/starter");
    const id = await cloneIt(user, router);
    await fromMenu(user, "Rename project");
    const title = await screen.findByRole("textbox", { name: "Name" });
    await user.clear(title);
    expect(screen.getByRole("button", { name: "Rename" })).toBeDisabled();
    await user.type(title, "My machine");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    expect(within(nav()).getByRole("link", { name: "My machine" })).toHaveAttribute("href", `/projects/${id}?tab=code`);
    expect(screen.getByTestId("project-title")).toHaveTextContent("My machine");

    await fromMenu(user, "Delete project");
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/examples/starter"));
    expect(myProjects()).toEqual([]);
    expect(within(nav()).queryByRole("button", { name: "My projects" })).not.toBeInTheDocument();
  });

  it("goes back to the home page for a project the reader has not", async () => {
    const { router } = await openPage("", "/projects/nothing/main.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});

describe("the code saved before projects", () => {
  it("is in My projects once the page opens, as its own project", async () => {
    const saved = STARTER.replace('id: "starter"', 'id: "mine"');
    localStorage.setItem(LEGACY_CODE_STORAGE_KEY, saved);
    await openPage();
    await userEvent.setup().click(await within(nav()).findByRole("button", { name: "My projects" }));
    const link = within(nav()).getByRole("link", { name: "Saved code (from before projects)" });
    expect(link.getAttribute("href")).toMatch(/^\/projects\/[a-z0-9]+$/);
    expect(myProjects()[0].origin).toEqual({ exampleId: null, files: { "main.ts": saved } });
  });
});
