import { describe, expect, it } from "vitest";

import { folderPath, navTree, type NavTreeNode } from "../../main/navTree";
import type { NavFolder } from "../../main/navFolders";
import {
  ENTRY_FILE_ICON,
  EXAMPLES_FOLDER_ID,
  examplesNavBranch,
  FILE_FOLDER_ICON,
  fileHint,
  FOLDER_ICON,
  localNavBranch,
  MACHINE_FILE_ICON,
  MY_PROJECTS_FOLDER_ID,
  myProjectsNavBranch,
  PLAIN_FILE_ICON,
  PROJECT_ICON,
  projectRoute,
} from "./projectNav";
import type { SpaceSnapshot } from "./projectSpace";
import type { ShippedProject } from "./shipped";

/** A node's shape: a folder as `{ id: [children] }`, a screen as its route. */
const shape = (nodes: readonly NavTreeNode[]): unknown[] =>
  nodes.map((node) => (node.kind === "folder" ? { [node.id]: shape(node.children ?? []) } : node.to));
/** A branch's folders' shape: a folder of the tree as `{ id: [children] }`, a project as its id. */
const folders = (nodes: readonly NavFolder[] | undefined): unknown[] => (nodes ?? []).map((node) => (node.to !== undefined ? node.id : { [node.id]: folders(node.children) }));

const project = (id: string, files: string[]): ShippedProject => ({ id, title: { en: id }, meta: {}, files, load: async () => ({}) });
const place = (projects: Record<string, string[]>, extra: Partial<SpaceSnapshot> = {}): SpaceSnapshot => ({
  folders: [],
  projects: Object.entries(projects).map(([path, files]) => ({ path, meta: { title: `T ${path}` }, files: Object.fromEntries(files.map((file) => [file, ""])), folders: [], diskRevision: 0 })),
  dir: undefined,
  connection: "ok",
  problem: undefined,
  ...extra,
});

describe("the projects' addresses", () => {
  it("are the project's own, or a file's: its path's segments as they are, encoded", () => {
    expect(projectRoute("example", "basics/starter")).toBe("/examples/basics/starter");
    expect(projectRoute("example", "basics/starter", "main.ts")).toBe("/examples/basics/starter/main.ts");
    expect(projectRoute("mine", "team/flow", "lib/utils.ts")).toBe("/projects/team/flow/lib/utils.ts");
    expect(projectRoute("local", "a b", "c d.ts")).toBe("/local/a%20b/c%20d.ts");
  });
});

describe("the Examples branch", () => {
  it("is the examples in their folders, each project a destination folder of its files", () => {
    const branch = examplesNavBranch([project("basics/a", ["main.ts", "x.ts"]), project("basics/c", ["main.ts"]), project("d", ["main.ts"])], {}, ["basics"]);
    expect(branch.folder).toMatchObject({ id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples" });
    expect(folders(branch.folder.children)).toEqual([{ "examples/basics/": ["examples/basics/a", "examples/basics/c"] }, "examples/d"]);
    const basics = branch.folder.children![0];
    expect(basics).toMatchObject({ labelKey: "nav.folder", label: { en: "basics", he: "basics" }, icon: FOLDER_ICON, keepFolder: true });
    expect(basics.actions).toBeUndefined();
    expect(basics.children?.map((sub) => [sub.to, sub.keepSearch, sub.label, sub.icon])).toEqual([
      ["/examples/basics/a", true, { en: "basics/a" }, PROJECT_ICON],
      ["/examples/basics/c", true, { en: "basics/c" }, PROJECT_ICON],
    ]);
    expect(branch.items.map((item) => [item.to, item.folder, item.label, item.keepSearch])).toEqual([
      ["/examples/basics/a/main.ts", "examples/basics/a", { en: "main.ts" }, true],
      ["/examples/basics/a/x.ts", "examples/basics/a", { en: "x.ts" }, true],
      ["/examples/basics/c/main.ts", "examples/basics/c", { en: "main.ts" }, true],
      ["/examples/d/main.ts", "examples/d", { en: "main.ts" }, true],
    ]);
  });

  it("is in the shipped tree beside Runtime v2: the folders, their projects and the projects' files", () => {
    const shipped = navTree();
    expect(shipped.map((node) => `${node.kind}:${node.id}`)).toEqual(["screen:/", `folder:${EXAMPLES_FOLDER_ID}`, `folder:${MY_PROJECTS_FOLDER_ID}`]);
    const examples = shipped[1].children ?? [];
    expect(examples.map((node) => node.id)).toEqual(["examples/basics/", "examples/orchestration/", "examples/runtime-v1/", "examples/runtime-v2/"]);
    expect(shape(examples.slice(3))).toEqual([
      {
        "examples/runtime-v2/": [
          {
            "examples/runtime-v2/draft": ["main.ts", "agentSession.ts", "events.ts", "ids.ts", "permissions.ts", "station.ts"].map((file) => projectRoute("example", "runtime-v2/draft", file)),
          },
        ],
      },
    ]);
    // Being on a project's file, or on the project itself, opens the chain down to it.
    expect(folderPath("/examples/basics/starter/main.ts")).toEqual(["examples", "examples/basics/", "examples/basics/starter"]);
    expect(folderPath("/examples/basics/starter")).toEqual(["examples", "examples/basics/", "examples/basics/starter"]);
  });
});

describe("the My projects branch", () => {
  it("is always drawn: a line in it while it holds nothing, none while it loads", () => {
    expect(myProjectsNavBranch(place({})).folder).toMatchObject({ id: MY_PROJECTS_FOLDER_ID, note: { key: "nav.folders.myProjectsEmpty" }, children: [] });
    expect(myProjectsNavBranch(place({}, { connection: "loading" })).folder.note).toBeUndefined();
    expect(myProjectsNavBranch(place({}, { folders: ["empty"] })).folder.note).toBeUndefined();
  });

  it("is a destination folder per project, named by its project.json's title in every language, its files the entry first", () => {
    const branch = myProjectsNavBranch(place({ p1: ["lib/a.ts", "main.ts"], p2: ["main.ts"] }));
    expect(branch.folder.children?.map((folder) => [folder.id, folder.to, folder.label, folder.icon])).toEqual([
      ["projects/p1", "/projects/p1", { en: "T p1", he: "T p1" }, PROJECT_ICON],
      ["projects/p2", "/projects/p2", { en: "T p2", he: "T p2" }, PROJECT_ICON],
    ]);
    expect(branch.items.map((item) => item.to)).toEqual(["/projects/p1/main.ts", "/projects/p1/lib/a.ts", "/projects/p2/main.ts"]);
  });

  it("draws a project's files in its folders, at any depth, each by its name", () => {
    const branch = myProjectsNavBranch(place({ p1: ["main.ts", "lib/a.ts", "lib/deep/b.ts", "api/c.ts", "z.ts"] }));
    const [p1] = branch.folder.children!;
    expect(p1.children?.map((folder) => [folder.id, folder.label, folder.icon, folder.keepFolder])).toEqual([
      ["projects/p1//api", { en: "api", he: "api" }, FILE_FOLDER_ICON, true],
      ["projects/p1//lib", { en: "lib", he: "lib" }, FILE_FOLDER_ICON, true],
    ]);
    expect(p1.children?.[1].children?.map((folder) => folder.id)).toEqual(["projects/p1//lib/deep"]);
    expect(branch.items.map((item) => [item.to, item.folder, item.label])).toEqual([
      ["/projects/p1/main.ts", "projects/p1", { en: "main.ts" }],
      ["/projects/p1/api/c.ts", "projects/p1//api", { en: "c.ts" }],
      ["/projects/p1/lib/a.ts", "projects/p1//lib", { en: "a.ts" }],
      ["/projects/p1/lib/deep/b.ts", "projects/p1//lib/deep", { en: "b.ts" }],
      ["/projects/p1/z.ts", "projects/p1", { en: "z.ts" }],
    ]);
  });

  it("draws a project's empty folders too, among its files' ones", () => {
    const snapshot = place({ p1: ["main.ts", "lib/a.ts"] });
    const withEmpty = { ...snapshot, projects: snapshot.projects.map((project) => ({ ...project, folders: ["docs/drafts", "lib/old"] })) };
    const [p1] = myProjectsNavBranch(withEmpty).folder.children!;
    expect(p1.children?.map((folder) => folder.id)).toEqual(["projects/p1//docs", "projects/p1//lib"]);
    expect(p1.children?.[0].children?.map((folder) => [folder.id, folder.children])).toEqual([["projects/p1//docs/drafts", []]]);
    expect(p1.children?.[1].children?.map((folder) => folder.id)).toEqual(["projects/p1//lib/old"]);
  });

  it("draws the projects in their folders, empty ones too, the folders first and by name, each with its actions", () => {
    const actionsOf = (folder: string) => [{ id: "rename", labelKey: "x", onSelect: () => folder }];
    const branch = myProjectsNavBranch(place({ "team/drafts/one": ["main.ts"], two: ["main.ts"], "team/three": ["main.ts"] }, { folders: ["archive", "team", "team/drafts"] }), {}, actionsOf);
    expect(folders(branch.folder.children)).toEqual([
      { "projects/archive/": [] },
      { "projects/team/": [{ "projects/team/drafts/": ["projects/team/drafts/one"] }, "projects/team/three"] },
      "projects/two",
    ]);
    expect(branch.folder.actions?.map((action) => action.id)).toEqual(["rename"]);
    expect(branch.folder.children?.[1]).toMatchObject({ labelKey: "nav.folder", label: { en: "team", he: "team" }, icon: FOLDER_ICON, keepFolder: true });
    expect(branch.folder.children?.[1].actions?.[0].onSelect()).toBe("team");
    // A project has no menu of its own here: its actions are the page's.
    expect(branch.folder.children?.[2].actions).toBeUndefined();
  });
});

describe("the Local folder branch", () => {
  it("is none when it is off, and draws a project in its folders on disk, its address its path", () => {
    expect(localNavBranch(null)).toBeNull();
    const branch = localNavBranch(place({ solo: ["main.ts"], "team/drafts/flow": ["main.ts"], "team/x": ["main.ts"] }, { folders: ["team", "team/drafts"], dir: "/disk" }))!;
    expect(folders(branch.folder.children)).toEqual([{ "local/team/": [{ "local/team/drafts/": ["local/team/drafts/flow"] }, "local/team/x"] }, "local/solo"]);
    expect(branch.folder.hint).toEqual({ key: "nav.folders.localHint", values: { dir: "/disk" } });
    expect(branch.items.map((item) => item.to)).toContain("/local/team/drafts/flow/main.ts");
  });

  it("says why it shows nothing: down, refused, loading, empty — and offers no action while unreachable", () => {
    const actionsOf = () => [{ id: "newFolder", labelKey: "x", onSelect: () => undefined }];
    expect(localNavBranch(place({}, { connection: "down" }), {}, actionsOf)?.folder).toMatchObject({ note: { key: "nav.folders.localDown" }, children: [] });
    expect(localNavBranch(place({}, { connection: "down" }), {}, actionsOf)?.folder.actions).toBeUndefined();
    expect(localNavBranch(place({}, { connection: "refused", problem: "no" }))?.folder.note).toEqual({ key: "nav.folders.localRefused", values: { message: "no" } });
    expect(localNavBranch(place({}, { connection: "loading" }))?.folder.note).toEqual({ key: "nav.folders.localLoading" });
    expect(localNavBranch(place({}))?.folder.note).toEqual({ key: "nav.folders.localEmpty" });
    expect(localNavBranch(place({}), {}, actionsOf)?.folder.actions?.map((action) => action.id)).toEqual(["newFolder"]);
  });
});

describe("a project's files, drawn as what they are", () => {
  const files = ["main.ts", "station.ts", "events.ts", "broken.ts", "data.json"];
  const machines = { "main.ts": ["machine"], "station.ts": ["station"], "events.ts": [], "broken.ts": null, "data.json": [] };
  const itemsOf = (known: boolean) => examplesNavBranch([project("g/p", files)], known ? { "example:g/p": machines } : {}, ["g"]).items;

  it("draws a file that defines a machine as a robot, the entry as the file that runs, the others as text", () => {
    expect(itemsOf(true).map((item) => [item.label?.en, item.icon])).toEqual([
      ["main.ts", ENTRY_FILE_ICON],
      ["broken.ts", PLAIN_FILE_ICON],
      ["data.json", PLAIN_FILE_ICON],
      ["events.ts", PLAIN_FILE_ICON],
      ["station.ts", MACHINE_FILE_ICON],
    ]);
  });

  it("says in the hint what the icon means: the machines, the entry, a file that couldn't be run", () => {
    expect(itemsOf(true).map((item) => item.hint)).toEqual([
      { key: "nav.fileHint.entryMachine", values: { file: "main.ts", names: "machine", count: 1 } },
      { key: "nav.fileHint.unknown", values: { file: "broken.ts", names: "", count: 0 } },
      undefined,
      undefined,
      { key: "nav.fileHint.machine", values: { file: "station.ts", names: "station", count: 1 } },
    ]);
    expect(fileHint("two.ts", ["a", "b"])).toEqual({ key: "nav.fileHint.machine", values: { file: "two.ts", names: "a, b", count: 2 } });
  });

  it("draws every file as text, the entry as the entry, until its project has been run", () => {
    expect(itemsOf(false).map((item) => item.icon)).toEqual([ENTRY_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON]);
    expect(itemsOf(false)[0].hint).toEqual({ key: "nav.fileHint.entry", values: { file: "main.ts", names: "", count: 0 } });
  });

  it("reads a reader's project's answer under its own key", () => {
    const branch = myProjectsNavBranch(place({ "team/c1": ["main.ts", "x.ts"] }), { "mine:team/c1": { "main.ts": [], "x.ts": ["x"] }, "example:team/c1": { "x.ts": [] } });
    expect(branch.items.map((item) => item.icon)).toEqual([ENTRY_FILE_ICON, MACHINE_FILE_ICON]);
  });
});
