import { describe, expect, it, vi } from "vitest";

import { fakeLocalFolder } from "../../../test/fakeLocalFolder";
import { LOCAL_CHANGED_EVENT } from "./localFolderStore";
import { ProjectSpace } from "./projectSpace";
import { memorySpaceBackend } from "./spaceBackend";
import { cloneExample, copyProject, moveProjectTo } from "./transfer";
import { shippedProjectById } from "./shipped";

/*
  A place's store (`projectSpace.ts`) — My projects' and the Local folder's alike — over the memory backend and the
  pretend disk (`src/test/fakeLocalFolder.ts`): loading, making, writing only what changed, folders, moves (the paths
  re-keyed, the page's path followed), deletes, the storage down and refusing, live reload, and a project copied or
  moved between two places.
*/

const STARTER = { title: "Starter", files: { "main.ts": "export const machine = 1;\n", "lib/a.ts": "a" } };
const data = (title: string, files: Record<string, string> = { "main.ts": "m" }) => ({ meta: { title }, files });
const paths = (space: ProjectSpace) => space.list().map((project) => project.path);

describe("a place's store", () => {
  it("loads the tree — folders, empty ones too, and projects with their files — by path", async () => {
    const space = new ProjectSpace(memorySpaceBackend({ projects: { "team/a": data("A"), b: data("B") }, folders: ["empty"] }));
    expect(space.snapshot().connection).toBe("loading");
    await space.ready;
    expect(space.loaded).toBe(true);
    expect(space.snapshot()).toMatchObject({ folders: ["empty", "team"], connection: "ok", problem: undefined });
    expect(space.list().map(({ path, meta, files }) => ({ path, meta, files }))).toEqual([
      { path: "b", meta: { title: "B" }, files: { "main.ts": "m" } },
      { path: "team/a", meta: { title: "A" }, files: { "main.ts": "m" } },
    ]);
  });

  it("makes a project in a folder under its name — the next free one when taken — the folders on the way with it", async () => {
    const space = new ProjectSpace(memorySpaceBackend({ projects: { "team/starter": data("S") } }));
    const seen: string[][] = [];
    space.subscribe(() => seen.push(paths(space)));
    expect(await space.createProject("team", "starter", data("Mine"))).toEqual({ kind: "done", path: "team/starter-2" });
    expect(await space.createProject("x/y", "flow", data("F"))).toEqual({ kind: "done", path: "x/y/flow" });
    expect(space.snapshot().folders).toEqual(["team", "x", "x/y"]);
    expect(seen.at(-1)).toEqual(["team/starter", "team/starter-2", "x/y/flow"]);
    expect(await space.createProject("Bad Folder", "p", data("P"))).toEqual({ kind: "failed", reason: "invalid" });
  });

  it("writes only what differs from its storage — a file changed, one new, one gone, the description — in the list before", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const firstSeen: unknown[] = [];
    local.store.subscribe(() => firstSeen.push(local.calls.length === 0 ? local.store.get("starter") : undefined));
    await local.store.update("starter", { files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" }, meta: { title: "Mine" } });
    expect(firstSeen[0]).toMatchObject({ meta: { title: "Mine" }, files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" } });
    expect(local.calls).toEqual(["meta starter", "write starter/main.ts", "write starter/lib/b.ts", "delete starter/lib/a.ts"]);
    expect(local.disk.get("starter")).toMatchObject({ title: "Mine", files: { "main.ts": "export const machine = 2;\n", "lib/b.ts": "b" } });
    expect(local.store.get("starter")?.diskRevision).toBe(0);
  });

  it("keeps a project's own folders as on disk: made empty, kept when emptied, gone when it says — written last", async () => {
    const local = fakeLocalFolder({ projects: { starter: { ...STARTER, folders: ["docs"] } } });
    await local.store.ready;
    expect(local.store.get("starter")?.folders).toEqual(["docs"]);
    // A folder made: written, alone.
    await local.store.update("starter", { folders: ["docs", "lib", "tests/unit"] });
    expect(local.calls).toEqual(["folders starter [docs tests/unit]"]);
    expect(local.disk.get("starter")?.folders).toEqual(["docs", "tests/unit"]);
    // A file into it: it holds something now, no longer kept.
    await local.store.update("starter", { files: { ...STARTER.files, "tests/unit/a.test.ts": "t" } });
    expect(local.store.get("starter")?.folders).toEqual(["docs"]);
    // Its last file deleted, no folders said: the folder stays, as on disk, written after the delete.
    local.calls.length = 0;
    await local.store.update("starter", { files: { "main.ts": STARTER.files["main.ts"] } });
    expect(local.calls).toEqual(["delete starter/lib/a.ts starter/tests/unit/a.test.ts", "folders starter [docs lib tests/unit]"]);
    expect(local.store.get("starter")?.folders).toEqual(["docs", "lib", "tests/unit"]);
    // A folder deleted: said by the folders the change gives.
    await local.store.update("starter", { folders: ["docs"] });
    expect(local.disk.get("starter")?.folders).toEqual(["docs"]);
  });

  it("says its folders after a delete that leaves a folder it no longer has — one renamed or deleted with only files in it", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    // lib → src: its file moved, no empty folder before or after, yet lib, left empty on disk, must go.
    await local.store.update("starter", { files: { "main.ts": STARTER.files["main.ts"], "src/a.ts": "a" }, folders: ["src"] });
    expect(local.calls).toEqual(["write starter/src/a.ts", "delete starter/lib/a.ts", "folders starter []"]);
    // src deleted with its file: the same.
    local.calls.length = 0;
    await local.store.update("starter", { files: { "main.ts": STARTER.files["main.ts"] }, folders: [] });
    expect(local.calls).toEqual(["delete starter/src/a.ts", "folders starter []"]);
  });

  it("copies a project's empty folders with it to another place", async () => {
    const mine = new ProjectSpace(memorySpaceBackend({ projects: { flow: { ...data("F"), folders: ["lib/empty"] } } }));
    const local = fakeLocalFolder();
    await Promise.all([mine.ready, local.store.ready]);
    expect(await copyProject(mine.get("flow")!, local.store, "")).toEqual({ kind: "done", path: "flow" });
    expect(local.disk.get("flow")?.folders).toEqual(["lib/empty"]);
  });

  it("makes, renames, moves and deletes folders — what they hold with them — and follows a path it held", async () => {
    const space = new ProjectSpace(memorySpaceBackend({ projects: { "team/drafts/flow": data("F"), "team/solo": data("S") } }));
    expect(await space.createFolder("archive/2025")).toEqual({ kind: "done", path: "archive/2025" });
    expect(await space.createFolder("archive")).toEqual({ kind: "failed", reason: "exists" });
    expect(await space.createFolder("team/solo/lib")).toEqual({ kind: "failed", reason: "intoProject" });
    expect(await space.move("team", "archive/2025/team")).toEqual({ kind: "done", path: "archive/2025/team" });
    expect(paths(space)).toEqual(["archive/2025/team/drafts/flow", "archive/2025/team/solo"]);
    expect(space.snapshot().folders).toEqual(["archive", "archive/2025", "archive/2025/team", "archive/2025/team/drafts"]);
    expect(space.movedPath("team/drafts/flow")).toBe("archive/2025/team/drafts/flow");
    expect(space.movedPath("team/drafts/flow/lib/a.ts")).toBe("archive/2025/team/drafts/flow/lib/a.ts");
    expect(space.movedPath("elsewhere")).toBe("elsewhere");
    expect(await space.move("archive/2025/team", "archive/2025/team/inner")).toEqual({ kind: "failed", reason: "intoItself" });
    expect(await space.remove("archive/2025")).toEqual({ kind: "done", path: "archive/2025" });
    expect(paths(space)).toEqual([]);
    expect(space.snapshot().folders).toEqual(["archive"]);
  });

  it("moves a project into a folder after the writes queued for it, its path new everywhere the store keeps it", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER, "team/starter": STARTER } });
    await local.store.ready;
    void local.store.update("starter", { files: { ...STARTER.files, "main.ts": "edited" } });
    expect(await local.store.moveProject("starter", "team")).toEqual({ kind: "done", path: "team/starter-2" });
    expect(local.calls.slice(-2)).toEqual(["write starter/main.ts", "move starter team/starter-2"]);
    expect(local.store.get("starter")).toBeUndefined();
    expect(local.store.get("team/starter-2")?.files["main.ts"]).toBe("edited");
    // What the store knows is stored moved with it: an edit now writes only what changed, at the new path.
    await local.store.update("team/starter-2", { files: { ...STARTER.files, "main.ts": "edited", "b.ts": "b" } });
    expect(local.calls.at(-1)).toBe("write team/starter-2/b.ts");
    expect(await local.store.moveProject("team/starter-2", "team")).toEqual({ kind: "done", path: "team/starter-2" });
  });

  it("keeps a write the storage didn't take, says why, and sends it with the next change or a refresh", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    local.setDown(true);
    await local.store.update("starter", { files: { ...STARTER.files, "main.ts": "typed while down" } });
    expect(local.store.snapshot().connection).toBe("down");
    expect(await local.store.moveProject("starter", "team")).toEqual({ kind: "failed", reason: "down" });
    expect(local.store.get("starter")?.files["main.ts"]).toBe("typed while down");
    local.setDown(false);
    await local.store.refresh();
    // The store's own unsaved change is not taken for one on disk, and is sent.
    await vi.waitFor(() => expect(local.disk.get("starter")?.files["main.ts"]).toBe("typed while down"));
    expect(local.store.get("starter")?.diskRevision).toBe(0);
    expect(local.store.snapshot()).toMatchObject({ connection: "ok", problem: undefined });
  });

  it("knows a clone's address from before paths (its storage's aliases)", async () => {
    const space = new ProjectSpace(memorySpaceBackend({ projects: { starter: data("S") }, aliases: { k3x9a1b2: "starter" } }));
    await space.ready;
    expect(space.aliasOf("k3x9a1b2")).toBe("starter");
    await space.moveProject("starter", "team");
    expect(space.aliasOf("k3x9a1b2")).toBe("team/starter");
    expect(space.aliasOf("nothing")).toBeUndefined();
  });
});

describe("live reload (the Local folder)", () => {
  it("takes a change on disk (the dev server's event): new files, counted in diskRevision — and not its own writes", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    // Its own write, then the event a server without echo suppression would send: nothing taken.
    await local.store.update("starter", { files: { ...STARTER.files, "main.ts": "ours" } });
    local.emit(LOCAL_CHANGED_EVENT, { project: "starter", paths: ["main.ts"] });
    await local.store.reloadProject("starter");
    expect(local.store.get("starter")?.diskRevision).toBe(0);

    // Someone else's.
    local.changeOnDisk("starter", { ...STARTER.files, "main.ts": "theirs" }, "Retitled");
    await vi.waitFor(() => expect(local.store.get("starter")?.diskRevision).toBe(1));
    expect(local.store.get("starter")).toMatchObject({ meta: { title: "Retitled" }, files: { "main.ts": "theirs" } });

    // A project made on disk joins; one deleted there goes.
    local.changeOnDisk("fresh", { "main.ts": "f" });
    await vi.waitFor(() => expect(paths(local.store)).toEqual(["fresh", "starter"]));
    local.changeOnDisk("fresh", null);
    await vi.waitFor(() => expect(paths(local.store)).toEqual(["starter"]));
    // An event that names nothing is let be.
    local.emit(LOCAL_CHANGED_EVENT, undefined);
    local.emit(LOCAL_CHANGED_EVENT, { paths: [] });
  });

  it("reads the tree again on a change in no project (a folder made, a project's folder moved on disk)", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    local.changeTreeOnDisk((entries) => {
      const project = entries.get("starter")!;
      entries.delete("starter");
      entries.set("team/starter", { ...project, path: "team/starter" });
      entries.set("empty", { path: "empty", kind: "folder" });
    });
    await vi.waitFor(() => expect(paths(local.store)).toEqual(["team/starter"]));
    expect(local.store.snapshot().folders).toEqual(["empty", "team"]);
  });

  it("reads again after a change of the page's queued behind a read, so its newer edit isn't overwritten", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    local.changeOnDisk("starter", { ...STARTER.files, "lib/a.ts": "theirs" });
    // The page's edit lands while the read is out.
    const saving = local.store.update("starter", { files: { ...STARTER.files, "main.ts": "mine" } });
    await saving;
    await vi.waitFor(() => expect(local.store.get("starter")?.files).toEqual({ "main.ts": "mine", "lib/a.ts": "theirs" }));
    expect(local.disk.get("starter")?.files).toEqual({ "main.ts": "mine", "lib/a.ts": "theirs" });
  });

  it("reads everything again when the dev server's socket is back after being down — not on its first connect", async () => {
    const local = fakeLocalFolder({ projects: { starter: STARTER } });
    await local.store.ready;
    const refresh = vi.spyOn(local.store, "refresh");
    local.emit("vite:ws:connect");
    expect(refresh).not.toHaveBeenCalled();
    local.setDown(true);
    await local.store.reloadProject("starter");
    expect(local.store.snapshot().connection).toBe("down");
    local.setDown(false);
    local.emit("vite:ws:connect");
    expect(refresh).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(local.store.snapshot().connection).toBe("ok"));
  });
});

describe("a project between places", () => {
  it("is copied as it is — the same project.json and files — and moved: copied, then deleted where it was", async () => {
    const mine = new ProjectSpace(memorySpaceBackend({ projects: { "team/flow": { meta: { title: "Flow", origin: "examples/basics/starter", tags: ["x"] }, files: { "main.ts": "m", "lib/a.ts": "a" } } } }));
    const local = fakeLocalFolder({ projects: { flow: STARTER } });
    await Promise.all([mine.ready, local.store.ready]);
    expect(await copyProject(mine.get("team/flow")!, local.store, "drafts")).toEqual({ kind: "done", path: "drafts/flow" });
    expect(local.disk.get("drafts/flow")).toMatchObject({ meta: { title: "Flow", origin: "examples/basics/starter", tags: ["x"] }, files: { "main.ts": "m", "lib/a.ts": "a" } });
    expect(await moveProjectTo(mine, "team/flow", local.store, "")).toEqual({ kind: "done", path: "flow-2" });
    expect(mine.get("team/flow")).toBeUndefined();
    expect(local.disk.get("flow-2")?.meta).toEqual({ title: "Flow", origin: "examples/basics/starter", tags: ["x"] });
    // And back, unchanged.
    expect(await moveProjectTo(local.store, "flow-2", mine, "team")).toEqual({ kind: "done", path: "team/flow-2" });
    expect(mine.get("team/flow-2")).toMatchObject({ meta: { title: "Flow", origin: "examples/basics/starter", tags: ["x"] }, files: { "main.ts": "m", "lib/a.ts": "a" } });
  });

  it("keeps the project where it was when the other place doesn't take it", async () => {
    const mine = new ProjectSpace(memorySpaceBackend({ projects: { flow: data("F") } }));
    const local = fakeLocalFolder();
    await Promise.all([mine.ready, local.store.ready]);
    local.setDown(true);
    expect(await moveProjectTo(mine, "flow", local.store, "")).toEqual({ kind: "failed", reason: "down" });
    expect(mine.get("flow")).toBeDefined();
  });

  it("clones an example: named after it, its project.json the clone's title and where it came from", async () => {
    const mine = new ProjectSpace(memorySpaceBackend());
    const starter = shippedProjectById("basics/starter")!;
    expect(await cloneExample(starter, { "main.ts": "m" }, mine, "", "Starter (yours)")).toEqual({ kind: "done", path: "starter" });
    expect(await cloneExample(starter, { "main.ts": "m" }, mine, "", "Starter (yours 2)")).toEqual({ kind: "done", path: "starter-2" });
    expect(mine.get("starter")?.meta).toEqual({ title: "Starter (yours)", origin: "examples/basics/starter" });
  });
});
