import { describe, expect, it } from "vitest";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";

import { folderPath, navTree, type NavTreeNode } from "../../main/navTree";
import {
  ENTRY_FILE_ICON,
  EXAMPLES_FOLDER_ID,
  examplesNavBranch,
  fileHint,
  MACHINE_FILE_ICON,
  FILE_FOLDER_ICON,
  localNavBranch,
  MY_PROJECTS_FOLDER_ID,
  myProjectsNavBranch,
  PLAIN_FILE_ICON,
  projectRoute,
} from "./projectNav";
import type { NavFolder } from "../../main/navFolders";
import type { StoredProject } from "./projectStore";
import type { ShippedProject } from "./shipped";

/** A node's shape: a folder as `{ id: [children] }`, a screen as its route. */
const shape = (nodes: readonly NavTreeNode[]): unknown[] =>
  nodes.map((node) => (node.kind === "folder" ? { [node.id]: shape(node.children ?? []) } : node.to));

const project = (id: string, group: ShippedProject["group"], files: string[]): ShippedProject => ({ id, title: { en: id }, group, files, load: async () => ({}) });

describe("the projects' addresses", () => {
  it("are the project's own, or a file's, its path's segments encoded", () => {
    expect(projectRoute("example", "starter")).toBe("/examples/starter");
    expect(projectRoute("example", "starter", "main.ts")).toBe("/examples/starter/main.ts");
    expect(projectRoute("mine", "ab12", "lib/utils.ts")).toBe("/projects/ab12/lib/utils.ts");
    expect(projectRoute("mine", "a b", "c d.ts")).toBe("/projects/a%20b/c%20d.ts");
    // A Local folder project's id is its path: its folders as they are.
    expect(projectRoute("local", "team/drafts/flow", "lib/a.ts")).toBe("/local/team/drafts/flow/lib/a.ts");
  });
});

describe("the Examples branch", () => {
  it("is a folder per group, a destination folder per project in it, a screen per file, in the list's order", () => {
    const branch = examplesNavBranch([project("a", "basics", ["main.ts", "x.ts"]), project("b", "orchestration", ["main.ts"]), project("c", "basics", ["main.ts"]), project("d", undefined, ["main.ts"])]);
    expect(branch.folder).toMatchObject({ id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples" });
    expect(branch.folder.children?.map((folder) => [folder.id, folder.labelKey, folder.children?.map((sub) => [sub.id, sub.to, sub.keepSearch, sub.label])])).toEqual([
      [
        "examples/basics",
        "machines.projects.groups.basics",
        [
          ["examples/basics/a", "/examples/a", true, { en: "a" }],
          ["examples/basics/c", "/examples/c", true, { en: "c" }],
        ],
      ],
      ["examples/orchestration", "machines.projects.groups.orchestration", [["examples/orchestration/b", "/examples/b", true, { en: "b" }]]],
      ["examples/d", "nav.project", undefined],
    ]);
    // A project is a folder, drawn as the groups are; its entry keeps the icon of the file that runs.
    expect(branch.folder.children?.[0].icon).toBe(FolderRoundedIcon);
    expect(branch.folder.children?.flatMap((folder) => (folder.children ?? [folder]).map((sub) => sub.icon))).toEqual(Array(4).fill(FolderRoundedIcon));
    expect(branch.items.filter((item) => item.to.endsWith("/main.ts")).every((item) => item.icon === ENTRY_FILE_ICON)).toBe(true);
    expect(branch.items.find((item) => item.to === "/examples/a/x.ts")?.icon).not.toBe(ENTRY_FILE_ICON);
    expect(branch.items.map((item) => [item.to, item.folder, item.label, item.keepSearch])).toEqual([
      ["/examples/a/main.ts", "examples/basics/a", { en: "main.ts" }, true],
      ["/examples/a/x.ts", "examples/basics/a", { en: "x.ts" }, true],
      ["/examples/b/main.ts", "examples/orchestration/b", { en: "main.ts" }, true],
      ["/examples/c/main.ts", "examples/basics/c", { en: "main.ts" }, true],
      ["/examples/d/main.ts", "examples/d", { en: "main.ts" }, true],
    ]);
  });

  it("is in the shipped tree beside Runtime v2: the groups, their projects and the projects' files", () => {
    const shipped = navTree();
    expect(shipped.map((node) => `${node.kind}:${node.id}`)).toEqual(["screen:/", `folder:${EXAMPLES_FOLDER_ID}`]);
    const groups = shipped[1].children ?? [];
    expect(groups.map((group) => group.id)).toEqual([
      "examples/runtimeV2",
      "examples/runtimeV1",
      "examples/basics",
      "examples/orchestration",
    ]);
    expect(shape(groups.slice(0, 1))).toEqual([
      {
        "examples/runtimeV2": [
          {
            "examples/runtimeV2/runtime-v2": ["main.ts", "agentSession.ts", "events.ts", "ids.ts", "permissions.ts", "station.ts"].map((file) =>
              projectRoute("example", "runtime-v2", file),
            ),
          },
        ],
      },
    ]);
    // Being on a project's file, or on the project itself, opens the chain down to it.
    expect(folderPath("/examples/starter/main.ts")).toEqual(["examples", "examples/basics", "examples/basics/starter"]);
    expect(folderPath("/examples/starter")).toEqual(["examples", "examples/basics", "examples/basics/starter"]);
  });
});

describe("the My projects branch", () => {
  const stored = (id: string, title: string, files: string[]): StoredProject => ({
    id,
    title,
    files: Object.fromEntries(files.map((file) => [file, ""])),
    origin: { exampleId: "starter", files: {} },
    created: 0,
    updated: 0,
  });

  it("is none while the reader has no project", () => {
    expect(myProjectsNavBranch([])).toBeNull();
  });

  it("is a destination folder per project, named by its title in every language, its files the entry first", () => {
    const branch = myProjectsNavBranch([stored("p1", "Starter (yours)", ["lib/a.ts", "main.ts"]), stored("p2", "שלי", ["main.ts"])])!;
    expect(branch.folder).toMatchObject({ id: MY_PROJECTS_FOLDER_ID, labelKey: "nav.folders.myProjects" });
    expect(branch.folder.children?.map((folder) => [folder.id, folder.to, folder.label])).toEqual([
      ["projects/p1", "/projects/p1", { en: "Starter (yours)", he: "Starter (yours)" }],
      ["projects/p2", "/projects/p2", { en: "שלי", he: "שלי" }],
    ]);
    expect(branch.folder.children?.map((folder) => folder.icon)).toEqual([FolderRoundedIcon, FolderRoundedIcon]);
    expect(branch.items.map((item) => item.to)).toEqual(["/projects/p1/main.ts", "/projects/p1/lib/a.ts", "/projects/p2/main.ts"]);
  });

  it("draws a project's files in its folders, at any depth, each by its name", () => {
    const branch = myProjectsNavBranch([stored("p1", "P", ["main.ts", "lib/a.ts", "lib/deep/b.ts", "api/c.ts", "z.ts"])])!;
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

  it("draws the projects in their folders, nested, the folders first and by name", () => {
    const branch = myProjectsNavBranch([
      { ...stored("p1", "One", ["main.ts"]), folder: "team/drafts" },
      stored("p2", "Two", ["main.ts"]),
      { ...stored("p3", "Three", ["main.ts"]), folder: "team" },
      { ...stored("p4", "Four", ["main.ts"]), folder: "archive" },
    ])!;
    const tree = (folders: readonly NavFolder[] | undefined): unknown[] => (folders ?? []).map((folder) => (folder.to !== undefined ? folder.id : { [folder.id]: tree(folder.children) }));
    expect(tree(branch.folder.children)).toEqual([
      { "projects/archive/": ["projects/p4"] },
      { "projects/team/": [{ "projects/team/drafts/": ["projects/p1"] }, "projects/p3"] },
      "projects/p2",
    ]);
    expect(branch.folder.children?.[1]).toMatchObject({ labelKey: "nav.folder", label: { en: "team", he: "team" }, icon: FolderRoundedIcon, keepFolder: true });
  });
});

describe("the Local folder branch", () => {
  const local = (ids: string[]) =>
    localNavBranch({
      projects: ids.map((id) => ({ id, title: id, files: { "main.ts": "" }, created: 0, updated: 0, diskRevision: 0 })),
      dir: "/disk",
      connection: "ok",
      problem: undefined,
    })!;

  it("draws a project in its folders on disk, its address its path", () => {
    const branch = local(["solo", "team/drafts/flow", "team/x"]);
    const team = branch.folder.children![0];
    expect(team).toMatchObject({ id: "local/team/", label: { en: "team" } });
    expect(team.children?.map((folder) => folder.id)).toEqual(["local/team/drafts/", "local/team/x"]);
    expect(team.children?.[0].children?.[0]).toMatchObject({ id: "local/team/drafts/flow", to: "/local/team/drafts/flow" });
    expect(branch.items.map((item) => item.to)).toContain("/local/team/drafts/flow/main.ts");
    expect(folderPath("/local/team/drafts/flow/main.ts", navTree({ projects: [], local: branchData(["team/drafts/flow"]), machines: {} }))).toEqual([
      "local",
      "local/team/",
      "local/team/drafts/",
      "local/team/drafts/flow",
    ]);
  });
});

const branchData = (ids: string[]) => ({
  projects: ids.map((id) => ({ id, title: id, files: { "main.ts": "" }, created: 0, updated: 0, diskRevision: 0 })),
  dir: "/disk",
  connection: "ok" as const,
  problem: undefined,
});

describe("a project's files, drawn as what they are", () => {
  const files = ["main.ts", "station.ts", "events.ts", "broken.ts", "data.json"];
  const machines = { "main.ts": ["machine"], "station.ts": ["station"], "events.ts": [], "broken.ts": null, "data.json": [] };
  const itemsOf = (known: boolean) => examplesNavBranch([project("p", "basics", files)], known ? { "example:p": machines } : {}).items;

  it("draws a file that defines a machine as a robot, the entry as the file that runs, the others as text", () => {
    expect(itemsOf(true).map((item) => [item.label?.en, item.icon])).toEqual([
      ["main.ts", ENTRY_FILE_ICON],
      ["station.ts", MACHINE_FILE_ICON],
      ["events.ts", PLAIN_FILE_ICON],
      ["broken.ts", PLAIN_FILE_ICON],
      ["data.json", PLAIN_FILE_ICON],
    ]);
  });

  it("says in the hint what the icon means: the machines, the entry, a file that couldn't be run", () => {
    expect(itemsOf(true).map((item) => item.hint)).toEqual([
      { key: "nav.fileHint.entryMachine", values: { file: "main.ts", names: "machine", count: 1 } },
      { key: "nav.fileHint.machine", values: { file: "station.ts", names: "station", count: 1 } },
      undefined,
      { key: "nav.fileHint.unknown", values: { file: "broken.ts", names: "", count: 0 } },
      undefined,
    ]);
    expect(fileHint("two.ts", ["a", "b"])).toEqual({ key: "nav.fileHint.machine", values: { file: "two.ts", names: "a, b", count: 2 } });
  });

  it("draws every file as text, the entry as the entry, until its project has been run", () => {
    expect(itemsOf(false).map((item) => item.icon)).toEqual([ENTRY_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON, PLAIN_FILE_ICON]);
    expect(itemsOf(false)[0].hint).toEqual({ key: "nav.fileHint.entry", values: { file: "main.ts", names: "", count: 0 } });
  });

  it("reads a clone's answer under its own key", () => {
    const stored: StoredProject = { id: "c1", title: "Mine", files: { "main.ts": "", "x.ts": "" }, origin: { exampleId: null, files: {} }, created: 0, updated: 0 };
    const branch = myProjectsNavBranch([stored], { "mine:c1": { "main.ts": [], "x.ts": ["x"] }, "example:c1": { "x.ts": [] } })!;
    expect(branch.items.map((item) => item.icon)).toEqual([ENTRY_FILE_ICON, MACHINE_FILE_ICON]);
  });
});
