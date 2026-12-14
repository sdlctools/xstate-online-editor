import { describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import i18n from "../../../i18n";
import { expectNoAxeViolations } from "../../../test/axe";
import { exampleFiles } from "../../../test/exampleFiles";
import { fakeEditorOf } from "../../../test/fakeMonacoHost";
import { FAKE_LOCAL_DIR, fakeLocalFolder, type FakeLocalFolder } from "../../../test/fakeLocalFolder";
import { renderApp } from "../../../test/renderApp";
import { resetLocalFolder } from "../projects/localFolder";
import { myProjectsSpace } from "../projects/myProjects";

// jsdom can't run Monaco: the Code tab's editor is its stand-in, a textbox over the same models (`fakeMonacoHost.ts`).
vi.mock("../projects/monacoHost", () => import("../../../test/fakeMonacoHost"));

/*
  Runtime v2 with the Local folder on (`yarn local`), over a pretend disk (`src/test/fakeLocalFolder.ts`: the real
  store, a client that keeps the folder in memory, the dev server's events stood in for): its folder in the sidebar,
  a project of it opened and edited as a clone is (no Reset changes), Clone asking where to, a change on disk
  reloading the open project, and the server gone. Then with it off, as plain `yarn dev` and a build have it.
*/

const STARTER = exampleFiles("basics/starter")["main.ts"];
const STARTER_TITLE = "Starter: states, a guard, a parent";
const DOWN = "The local server isn't answering — is yarn local running?";

/** The Local folder on, holding the starter example's entry as the project `machine`. */
const withLocal = (projects = { machine: { title: "My machine", files: { "main.ts": STARTER } } }): FakeLocalFolder => {
  const local = fakeLocalFolder({ projects });
  resetLocalFolder(local.store);
  return local;
};

const openPage = async (path: string) => {
  const view = renderApp(path);
  await screen.findByRole("tablist", { name: "Runtime views" }, { timeout: 10000 });
  return view;
};
const nav = () => screen.getByRole("navigation", { name: "Main navigation" });
const editor = (file = "main.ts") => screen.findByRole("textbox", { name: `The code of ${file}` });
const trailText = () => within(screen.getByRole("navigation", { name: "Where the project is" })).getAllByRole("listitem").map((item) => item.textContent);
const tabNames = () => within(screen.getByRole("tablist", { name: "The project's open files" })).getAllByRole("tab").map((tab) => tab.textContent);
const typeInto = async (text: string) => {
  const fake = fakeEditorOf(await editor());
  act(() => fake.type(text));
};
const state = () => screen.getByTestId("playground-tabs-state");

describe("the Local folder in the sidebar", () => {
  it("is a third folder, after My projects, named by its path on disk: its projects, their files", async () => {
    const user = userEvent.setup();
    withLocal();
    await openPage("/");
    const folder = within(nav()).getByRole("button", { name: "Local folder" });
    await waitFor(() => expect(folder).toHaveAccessibleDescription(`Projects on disk, in ${FAKE_LOCAL_DIR}`));
    expect(folder).toHaveAttribute("aria-expanded", "false");
    await user.click(folder);
    expect(within(nav()).getByRole("link", { name: "My machine" })).toHaveAttribute("href", "/local/machine");
    await user.click(within(nav()).getByRole("button", { name: "Open My machine" }));
    expect(within(nav()).getByRole("link", { name: "main.ts" })).toHaveAttribute("href", "/local/machine/main.ts");
    await expectNoAxeViolations(nav());
  });

  it("says when it holds no project", async () => {
    const user = userEvent.setup();
    withLocal({} as never);
    await openPage("/");
    await user.click(within(nav()).getByRole("button", { name: "Local folder" }));
    expect(await within(nav()).findByRole("status")).toHaveTextContent("No project here yet: clone an example into it.");
  });

  it("says when its server isn't answering — its tooltip, a line in it, its rail menu — and lists it once it answers", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    local.setDown(true);
    await openPage("/");
    const folder = within(nav()).getByRole("button", { name: "Local folder" });
    // The tooltip is the folder's description while it is closed (MUI's `describeChild`).
    await waitFor(() => expect(folder).toHaveAccessibleDescription(DOWN));
    await user.click(folder);
    expect(await within(nav()).findByRole("status")).toHaveTextContent(DOWN);
    expect(within(nav()).queryByRole("link", { name: "My machine" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Collapse navigation" }));
    await user.click(within(nav()).getByRole("button", { name: "Local folder" }));
    expect(await screen.findByRole("menuitem", { name: DOWN })).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Expand navigation" }));

    local.setDown(false);
    await act(() => local.store.refresh());
    expect(await within(nav()).findByRole("link", { name: "My machine" })).toBeInTheDocument();
    expect(within(nav()).queryByRole("status")).not.toBeInTheDocument();
  });

  it("is named in Hebrew, its path left as written", async () => {
    await i18n.changeLanguage("he");
    withLocal();
    renderApp("/");
    const hebrewNav = await screen.findByRole("navigation", { name: "ניווט ראשי" });
    await waitFor(() => expect(within(hebrewNav).getByRole("button", { name: "תיקייה מקומית" })).toHaveAccessibleDescription(`פרויקטים בדיסק, בתיקייה ${FAKE_LOCAL_DIR}`));
  });
});

describe("a Local folder project", () => {
  it("opens at /local/<path>/<file>, editable, under Local folder — no Reset changes, as it says no example — and saves an edit to disk", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    await openPage("/local/machine/main.ts?tab=code");
    expect(await editor()).not.toHaveAttribute("aria-readonly");
    expect(trailText()).toEqual(["Local folder", "My machine"]);
    await waitFor(() => expect(document.title).toBe("My machine — xstate-online-editor"));
    expect(within(nav()).getByRole("link", { name: "main.ts" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: "Reset changes" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("project-read-only")).not.toBeInTheDocument();
    await expectNoAxeViolations(screen.getByRole("main"));

    await typeInto(STARTER.replace('initial: "Initial state"', 'initial: "Another state"'));
    await waitFor(() => expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saving…"));
    await waitFor(() => expect(local.disk.get("machine")?.files["main.ts"]).toContain('initial: "Another state"'));
    expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved");
    await user.click(screen.getByRole("tab", { name: "Status" }));
    await waitFor(() => expect(state()).toHaveTextContent("Another state"));
  });

  it("adds a file, renames and deletes the project — on disk, the delete saying so", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    const { router } = await openPage("/local/machine/main.ts?tab=code");
    await editor();
    await user.click(screen.getByRole("button", { name: "New file" }));
    await user.type(await screen.findByRole("textbox", { name: "File name" }), "lib/api");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/local/machine/lib/api.ts"));
    await waitFor(() => expect(local.disk.get("machine")?.files).toEqual({ "main.ts": STARTER, "lib/api.ts": "" }));

    // A folder of the project's own — in the file on screen's folder, at first — made on disk, empty; renamed; deleted
    // with what it holds, the dialog saying from disk.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "New folder" }));
    expect(screen.getByRole("combobox", { name: "In folder" })).toHaveTextContent("lib");
    await user.type(await screen.findByRole("textbox", { name: "Folder name" }), "docs{Enter}");
    await waitFor(() => expect(local.disk.get("machine")?.folders).toEqual(["lib/docs"]));
    expect(local.calls.at(-1)).toBe("folders machine [lib/docs]");
    // Renamed on disk, everything in it going with it; the file on screen followed.
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename folder…" }));
    const renameDialog = await screen.findByRole("dialog", { name: "Rename a folder of the project" });
    expect(renameDialog).toHaveTextContent("Everything in it goes with it, on disk too.");
    const newName = within(renameDialog).getByRole("textbox", { name: "New name" });
    await user.clear(newName);
    await user.type(newName, "src{Enter}");
    await waitFor(() => expect(local.disk.get("machine")?.files).toEqual({ "main.ts": STARTER, "src/api.ts": "" }));
    expect(local.disk.get("machine")?.folders).toEqual(["src/docs"]);
    expect(router.state.location.pathname).toBe("/local/machine/src/api.ts");
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete folder…" }));
    const folderDialog = await screen.findByRole("dialog", { name: "Delete a folder of the project" });
    // The file on screen's folder first.
    expect(within(folderDialog).getByTestId("project-delete-folder-message")).toHaveTextContent("src is deleted, with the file in it. They go from the project's folder on disk.");
    await user.click(within(folderDialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(local.disk.get("machine")?.files).toEqual({ "main.ts": STARTER }));
    expect(router.state.location.pathname).toBe("/local/machine/main.ts");
    expect(local.disk.get("machine")?.folders).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Rename project" }));
    const title = await screen.findByRole("textbox", { name: "Name" });
    await user.clear(title);
    await user.type(title, "Renamed");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(local.disk.get("machine")?.title).toBe("Renamed"));
    expect(within(nav()).getByRole("link", { name: "Renamed" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete project" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("The project's files are deleted from the local folder on disk; anything else in its folder stays.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    await waitFor(() => expect(local.disk.has("machine")).toBe(false));
  });

  it("opens a project in folders on disk at its path, the folders in the trail and the sidebar", async () => {
    withLocal({ "team/drafts/machine": { title: "Deep", files: { "main.ts": STARTER, "lib/a.ts": "export const a = 1;\n" } } } as never);
    const { router } = await openPage("/local/team/drafts/machine/lib/a.ts?tab=code");
    expect(await editor("lib/a.ts")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/local/team/drafts/machine/lib/a.ts");
    expect(trailText()).toEqual(["Local folder", "team", "drafts", "Deep"]);
    // The chain down to the file is open: the folders on disk, the project, its own folder.
    for (const name of ["Local folder", "team", "drafts", "Close Deep", "lib"]) expect(within(nav()).getByRole("button", { name })).toHaveAttribute("aria-expanded", "true");
    expect(within(nav()).getByRole("link", { name: "a.ts" })).toHaveAttribute("aria-current", "page");
  });

  it("moves to another folder on disk, the page following to its new address with its file open", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    const { router } = await openPage("/local/machine/main.ts?tab=code");
    await editor();
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move to folder" }));
    const field = await screen.findByRole("textbox", { name: "Folder" });
    expect(screen.getByRole("dialog")).toHaveTextContent("The project's folder moves on disk.");
    await user.type(field, "Team A");
    expect(screen.getByRole("dialog")).toHaveTextContent('Team A: each folder\'s name starts with a letter or a digit');
    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
    await user.clear(field);
    await user.type(field, "team/drafts");
    await user.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/local/team/drafts/machine/main.ts"));
    expect(router.state.location.search).toBe("?tab=code");
    expect(local.disk.has("machine")).toBe(false);
    expect(local.disk.get("team/drafts/machine")?.files["main.ts"]).toBe(STARTER);
    expect(await editor()).toBeInTheDocument();
    expect(trailText()).toEqual(["Local folder", "team", "drafts", "My machine"]);
  });

  it("reloads when its files change on disk, as an edit saved reloads it", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    await openPage("/local/machine/main.ts?tab=code");
    await editor();
    local.changeOnDisk("machine", { "main.ts": STARTER.replace('initial: "Initial state"', 'initial: "Another state"') });
    await waitFor(async () => expect(fakeEditorOf(await editor()).text()).toContain('initial: "Another state"'));
    // A change taken from disk, not one to save.
    expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved");
    await user.click(screen.getByRole("tab", { name: "Status" }));
    await waitFor(() => expect(state()).toHaveTextContent("Another state"));
    // Its own writes don't come back as changes.
    expect(local.calls).toEqual([]);
  });

  it("takes the disk's version over typing not saved yet, and says so", async () => {
    const local = withLocal();
    await openPage("/local/machine/main.ts?tab=code");
    await typeInto(`${STARTER}// typed\n`);
    expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saving…");
    local.changeOnDisk("machine", { "main.ts": `${STARTER}// from another editor\n` });
    expect(await screen.findByText("The project changed on disk: the files on disk are open now, and your last typing was dropped.")).toBeInTheDocument();
    expect(fakeEditorOf(await editor()).text()).toContain("// from another editor");
    expect(screen.getByTestId("project-save-status")).toHaveTextContent("Saved");
    // The typing is not written afterwards over the disk's.
    await new Promise((done) => setTimeout(done, 700));
    expect(local.disk.get("machine")?.files["main.ts"]).toContain("// from another editor");
    expect(local.calls).toEqual([]);
  });

  it("says when its server isn't answering — the page, then a save — and carries on with Retry once it is back", async () => {
    const user = userEvent.setup();
    const local = withLocal();
    local.setDown(true);
    const { router } = await openPage("/local/machine/main.ts?tab=code");
    const unavailable = await screen.findByTestId("project-local-unavailable");
    expect(unavailable).toHaveTextContent(DOWN);
    expect(router.state.location.pathname).toBe("/local/machine/main.ts");

    local.setDown(false);
    await user.click(within(unavailable).getByRole("button", { name: "Retry" }));
    expect(await editor()).not.toHaveAttribute("aria-readonly");

    local.setDown(true);
    await typeInto(`${STARTER}// while down\n`);
    const trouble = await screen.findByTestId("project-local-trouble", {}, { timeout: 3000 });
    expect(trouble).toHaveTextContent("Not saved to the local folder");
    expect(trouble).toHaveTextContent(DOWN);
    local.setDown(false);
    await user.click(within(trouble).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(local.disk.get("machine")?.files["main.ts"]).toContain("// while down"));
    await waitFor(() => expect(screen.queryByTestId("project-local-trouble")).not.toBeInTheDocument());
  });

  it("goes home for a project the folder hasn't", async () => {
    withLocal();
    const { router } = await openPage("/local/nothing/main.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});

describe("Clone, with the Local folder on", () => {
  it("asks where to: My projects (chosen first) or the Local folder, its path said", async () => {
    const user = userEvent.setup();
    const local = withLocal({} as never);
    const { router } = await openPage("/examples/basics/starter?tab=code");
    await editor();
    const clone = screen.getByRole("button", { name: "Clone" });
    expect(clone).toHaveAttribute("aria-haspopup", "dialog");
    await user.click(clone);
    const dialog = await screen.findByRole("dialog", { name: "Clone to where?" });
    const group = within(dialog).getByRole("radiogroup", { name: "Keep the clone in" });
    expect(within(group).getByRole("radio", { name: "My projects" })).toBeChecked();
    expect(dialog).toHaveTextContent("In this browser (IndexedDB), and only in it.");
    await user.click(within(group).getByRole("radio", { name: "Local folder" }));
    expect(dialog).toHaveTextContent(`On disk, as a folder of its own in ${FAKE_LOCAL_DIR}`);
    await expectNoAxeViolations(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Clone" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/local/starter/main.ts"));
    expect(local.disk.get("starter")).toMatchObject({ meta: { title: `${STARTER_TITLE} (yours)`, origin: "examples/basics/starter" }, files: { "main.ts": STARTER } });
    await waitFor(() => expect(trailText()).toEqual(["Local folder", `${STARTER_TITLE} (yours)`]));
    expect(await editor()).not.toHaveAttribute("aria-readonly");
    expect(myProjectsSpace().list()).toEqual([]);

    // Into My projects, as before.
    await router.navigate("/examples/basics/starter?tab=code");
    await user.click(await screen.findByRole("button", { name: "Clone" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Clone to where?" })).getByRole("button", { name: "Clone" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/starter/main.ts"));
    expect(myProjectsSpace().list().map((project) => project.meta.title)).toEqual([`${STARTER_TITLE} (yours)`]);
  });

  it("says why a clone into the Local folder wasn't made, the example left open", async () => {
    const user = userEvent.setup();
    const local = withLocal({} as never);
    const { router } = await openPage("/examples/basics/starter?tab=code");
    await editor();
    local.setDown(true);
    await user.click(screen.getByRole("button", { name: "Clone" }));
    const dialog = await screen.findByRole("dialog", { name: "Clone to where?" });
    await user.click(within(dialog).getByRole("radio", { name: "Local folder" }));
    await user.click(within(dialog).getByRole("button", { name: "Clone" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(DOWN);
    expect(router.state.location.pathname).toBe("/examples/basics/starter");
  });

  it("clones into a folder of the place chosen, made on the way", async () => {
    const user = userEvent.setup();
    const local = withLocal({} as never);
    const { router } = await openPage("/examples/basics/starter?tab=code");
    await editor();
    await user.click(screen.getByRole("button", { name: "Clone" }));
    const dialog = await screen.findByRole("dialog", { name: "Clone to where?" });
    await user.click(within(dialog).getByRole("radio", { name: "Local folder" }));
    const folder = within(dialog).getByRole("textbox", { name: "Folder" });
    await user.type(folder, "Bad Name");
    expect(within(dialog).getByRole("button", { name: "Clone" })).toBeDisabled();
    await user.clear(folder);
    await user.type(folder, "team/drafts");
    await user.click(within(dialog).getByRole("button", { name: "Clone" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/local/team/drafts/starter/main.ts"));
    expect(local.disk.has("team/drafts/starter")).toBe(true);
  });
});

describe("a project between My projects and the Local folder", () => {
  it("moves to the other place — the same project.json and files — and back, the page following", async () => {
    const user = userEvent.setup();
    const local = withLocal({ "team/machine": { title: "My machine", files: { "main.ts": STARTER, "lib/a.ts": "a" } } } as never);
    const { router } = await openPage("/local/team/machine/lib/a.ts?tab=code");
    await editor("lib/a.ts");
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move to…" }));
    const dialog = await screen.findByRole("dialog", { name: "Move to where?" });
    // The other place only: a move within the Local folder is Move to folder.
    expect(within(dialog).queryByRole("radio", { name: "Local folder" })).toBeNull();
    await user.type(within(dialog).getByRole("textbox", { name: "Folder" }), "mine");
    await user.click(within(dialog).getByRole("button", { name: "Move" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects/mine/machine/lib/a.ts"));
    expect(local.disk.has("team/machine")).toBe(false);
    expect(myProjectsSpace().get("mine/machine")).toMatchObject({ meta: { title: "My machine" }, files: { "main.ts": STARTER, "lib/a.ts": "a" } });
    await waitFor(() => expect(trailText()).toEqual(["My projects", "mine", "My machine"]));

    // And back, as it was.
    await waitFor(() => expect(tabNames()).toContain("lib/a.ts"));
    await user.click(screen.getByRole("button", { name: "Project actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move to…" }));
    await user.click(within(await screen.findByRole("dialog", { name: "Move to where?" })).getByRole("button", { name: "Move" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/local/machine/lib/a.ts"));
    expect(local.disk.get("machine")).toMatchObject({ meta: { title: "My machine" }, files: { "main.ts": STARTER, "lib/a.ts": "a" } });
    expect(myProjectsSpace().list()).toEqual([]);
  });

  it("is reset to the example it came from, on disk too", async () => {
    const user = userEvent.setup();
    const local = fakeLocalFolder({ projects: {} });
    await local.store.createProject("", "starter", { meta: { title: "Mine", origin: "examples/basics/starter" }, files: { "main.ts": "// changed" } });
    resetLocalFolder(local.store);
    await openPage("/local/starter/main.ts?tab=code");
    await editor();
    const reset = await screen.findByRole("button", { name: "Reset changes" });
    await waitFor(() => expect(reset).toBeEnabled());
    await user.click(reset);
    await user.click(within(await screen.findByRole("dialog", { name: "Reset changes?" })).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(local.disk.get("starter")?.files).toEqual({ "main.ts": STARTER }));
  });
});

describe("the Local folder's folders in the sidebar", () => {
  it("are made on disk from a folder's page, and deleted from their ⋮ menu", async () => {
    const user = userEvent.setup();
    const local = withLocal({ "team/machine": { title: "My machine", files: { "main.ts": STARTER } } } as never);
    renderApp("/local");
    await user.click(await screen.findByRole("button", { name: "New folder" }, { timeout: 10000 }));
    await user.type(await screen.findByRole("textbox", { name: "Folder name" }), "drafts");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(local.disk.folders()).toContain("drafts"));
    expect(local.calls.at(-1)).toBe("folder drafts");
    await user.click(within(nav()).getByRole("button", { name: "Local folder" }));

    await user.click(within(nav()).getByRole("button", { name: "Actions for team" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete folder" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete team?" });
    expect(dialog).toHaveTextContent("The folder and the project in it are deleted from the local folder on disk; anything else in it stays.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(local.disk.has("team/machine")).toBe(false));
    expect(local.calls.at(-1)).toBe("remove team");
  });

  it("says so when the server isn't answering, the folder left as it was", async () => {
    const user = userEvent.setup();
    const local = withLocal({ "team/machine": { title: "My machine", files: { "main.ts": STARTER } } } as never);
    await openPage("/");
    await user.click(within(nav()).getByRole("button", { name: "Local folder" }));
    await user.click(await within(nav()).findByRole("button", { name: "Actions for team" }));
    local.setDown(true);
    await user.click(await screen.findByRole("menuitem", { name: "Rename folder" }));
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    await user.clear(name);
    await user.type(name, "crew");
    await user.click(screen.getByRole("button", { name: "Rename" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(DOWN);
    local.setDown(false);
    expect(local.disk.has("team/machine")).toBe(true);
  });
});

describe("with the Local folder off (plain yarn dev, a build)", () => {
  it("shows no Local folder, clones into My projects at once, and sends its addresses home", async () => {
    const user = userEvent.setup();
    const { router } = await openPage("/examples/basics/starter?tab=code");
    expect(within(nav()).queryByRole("button", { name: "Local folder" })).not.toBeInTheDocument();
    await editor();
    const clone = screen.getByRole("button", { name: "Clone" });
    expect(clone).not.toHaveAttribute("aria-haspopup");
    await user.click(clone);
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/projects\/[a-z0-9]+\/main\.ts$/));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await router.navigate("/local/machine/main.ts");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});
