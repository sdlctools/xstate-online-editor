import { describe, expect, it } from "vitest";

import { migrateV1 } from "./idbBackend";
import { memorySpaceBackend, treeOfEntries } from "./spaceBackend";

/*
  The browser's storage of a place (My projects): the tree as entries, judged as the disk's server judges it, through
  the memory backend (IndexedDB itself is checked in a browser: no fake-indexeddb here) — and version 1's records
  moved into the tree.
*/

const project = (title: string, files: Record<string, string> = { "main.ts": "m" }) => ({ meta: { title }, files });

describe("the tree as entries", () => {
  it("is its folders — every folder on the way to a project too — and its projects", () => {
    expect(
      treeOfEntries([
        { path: "team/drafts/flow", kind: "project", meta: {}, files: { "main.ts": "", "lib/a.ts": "" } },
        { path: "empty", kind: "folder" },
      ]),
    ).toEqual({ folders: ["empty", "team", "team/drafts"], projects: [{ path: "team/drafts/flow", meta: {}, files: ["lib/a.ts", "main.ts"] }] });
  });
});

describe("a place kept in memory", () => {
  it("makes a project (the folders on the way kept), reads it, writes its description and files", async () => {
    const backend = memorySpaceBackend();
    expect(await backend.createProject("team/starter", project("Starter"))).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["team"], projects: [{ path: "team/starter", meta: { title: "Starter" }, files: ["main.ts"] }] });
    expect(await backend.writeMeta("team/starter", { title: "Renamed", extra: 1 })).toEqual({ kind: "done" });
    expect(await backend.writeFile("team/starter", "lib/a.ts", "a")).toEqual({ kind: "done" });
    expect(await backend.deleteFiles("team/starter", ["main.ts"])).toEqual({ kind: "done" });
    expect(await backend.read("team/starter")).toEqual({ kind: "project", project: { meta: { title: "Renamed", extra: 1 }, files: { "lib/a.ts": "a" } } });
    expect(await backend.deleteFiles("team/starter", ["gone.ts"])).toMatchObject({ kind: "refused" });
    expect(await backend.read("nowhere")).toEqual({ kind: "missing" });
    expect(await backend.writeFile("nowhere", "a.ts", "a")).toEqual({ kind: "missing" });
  });

  it("refuses a project or a folder where anything is, inside a project, or at a path that is no path", async () => {
    const backend = memorySpaceBackend({ projects: { starter: project("S") }, folders: ["team"] });
    expect(await backend.createProject("starter", project("T"))).toEqual({ kind: "exists" });
    expect(await backend.createProject("team", project("T"))).toEqual({ kind: "exists" });
    expect(await backend.createFolder("team")).toEqual({ kind: "exists" });
    expect(await backend.createFolder("starter/lib")).toMatchObject({ kind: "refused" });
    expect(await backend.createProject("Bad Name", project("T"))).toMatchObject({ kind: "refused" });
    expect(await backend.createFolder("team/drafts/deep")).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["team", "team/drafts", "team/drafts/deep"] });
  });

  it("moves a project or a folder with what it holds — the folders it leaves kept — and its aliases with it", async () => {
    const backend = memorySpaceBackend({ projects: { "team/a": project("A"), "team/drafts/b": project("B"), c: project("C") }, aliases: { old: "team/drafts/b" } });
    expect(await backend.move("team/drafts/b", "b")).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["team", "team/drafts"], projects: [{ path: "b" }, { path: "c" }, { path: "team/a" }] });
    expect(await backend.aliases?.()).toEqual({ old: "b" });
    expect(await backend.move("team", "archive/team")).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["archive", "archive/team", "archive/team/drafts"], projects: [{ path: "archive/team/a" }, { path: "b" }, { path: "c" }] });
    expect(await backend.move("b", "c")).toEqual({ kind: "exists" });
    expect(await backend.move("archive", "archive/x")).toMatchObject({ kind: "refused" });
    expect(await backend.move("b", "c/lib/b")).toMatchObject({ kind: "refused" });
    expect(await backend.move("nowhere", "x")).toEqual({ kind: "missing" });
  });

  it("removes a project, or a folder and all it holds — the folder it was in kept — and their aliases", async () => {
    const backend = memorySpaceBackend({ projects: { "team/a": project("A"), "team/drafts/b": project("B") }, aliases: { old: "team/drafts/b" } });
    expect(await backend.remove("team/drafts")).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["team"], projects: [{ path: "team/a" }] });
    expect(await backend.aliases?.()).toEqual({});
    expect(await backend.remove("team/a")).toEqual({ kind: "done" });
    expect(await backend.tree()).toMatchObject({ folders: ["team"], projects: [] });
    expect(await backend.remove("team/a")).toEqual({ kind: "missing" });
  });

  it("hands out copies: the caller's objects are never what it keeps", async () => {
    const files = { "main.ts": "m" };
    const backend = memorySpaceBackend();
    await backend.createProject("p", { meta: { title: "T" }, files });
    files["main.ts"] = "changed";
    const read = await backend.read("p");
    expect(read).toEqual({ kind: "project", project: { meta: { title: "T" }, files: { "main.ts": "m" } } });
    if (read.kind === "project") (read.project.files as Record<string, string>)["main.ts"] = "x";
    expect(await backend.read("p")).toMatchObject({ project: { files: { "main.ts": "m" } } });
  });
});

describe("My projects from version 1", () => {
  it("moves each record into the tree: named after its example (or its title), its folder's names made plain, its old id an alias", () => {
    const { entries, aliases } = migrateV1([
      { id: "k2", title: "Starter (yours 2)", files: { "main.ts": "2" }, origin: { exampleId: "starter", files: {} }, created: 2 },
      { id: "k1", title: "Starter (yours)", files: { "main.ts": "1" }, origin: { exampleId: "starter", files: {} }, created: 1 },
      { id: "k3", title: "My machine", files: { "main.ts": "3", "lib/a.ts": "a" }, origin: { exampleId: null, files: {} }, folder: "Team A/drafts", created: 3 },
      { id: "k4", title: "Draft", files: {}, origin: { exampleId: "runtime-v2-draft", files: {} }, created: 4 },
      { title: "No id" } as never,
    ]);
    expect(entries.filter((entry) => entry.kind === "project")).toEqual([
      { path: "starter", kind: "project", meta: { title: "Starter (yours)", origin: "examples/basics/starter" }, files: { "main.ts": "1" } },
      { path: "starter-2", kind: "project", meta: { title: "Starter (yours 2)", origin: "examples/basics/starter" }, files: { "main.ts": "2" } },
      { path: "team-a/drafts/my-machine", kind: "project", meta: { title: "My machine" }, files: { "main.ts": "3", "lib/a.ts": "a" } },
      { path: "draft", kind: "project", meta: { title: "Draft", origin: "examples/runtime-v2/draft" }, files: {} },
    ]);
    expect(entries.filter((entry) => entry.kind === "folder").map((entry) => entry.path)).toEqual(["team-a/drafts", "team-a"]);
    expect(aliases).toEqual([
      ["k1", "starter"],
      ["k2", "starter-2"],
      ["k3", "team-a/drafts/my-machine"],
      ["k4", "draft"],
    ]);
  });
});
