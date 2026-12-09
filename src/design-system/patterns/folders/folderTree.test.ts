import { describe, expect, it } from "vitest";

import {
  flattenFolders,
  folderChildren,
  folderForest,
  folderPath,
  folderSubtree,
  recordsInFolder,
  type FolderBranch,
  type FolderNode,
} from "./folderTree";

const folder = (id: string, name: string, parentId: string | null = null): FolderNode => ({ id, name, parentId });

/** Three levels, out of order. */
const FOLDERS: FolderNode[] = [
  folder("clients", "Clients", "work"),
  folder("work", "Work"),
  folder("acme", "Acme", "clients"),
  folder("zenith", "Zenith", "clients"),
  folder("home", "Home"),
  folder("archive", "Archive", "work"),
];

/** A half-broken list: a parent that is not there, a folder its own parent, a two-folder cycle. */
const BROKEN: FolderNode[] = [
  folder("orphan", "Orphan", "missing"),
  folder("self", "Self", "self"),
  folder("loop-b", "Loop B", "loop-a"),
  folder("loop-a", "Loop A", "loop-b"),
];

const ids = (list: readonly FolderNode[]) => list.map((one) => one.id);
const branchIds = (forest: readonly FolderBranch[]): unknown[] =>
  forest.map(({ folder: one, children }) => (children.length === 0 ? one.id : [one.id, branchIds(children)]));

describe("folderChildren", () => {
  it("lists a folder's direct children by name, the top level under null", () => {
    expect(ids(folderChildren(FOLDERS, null))).toEqual(["home", "work"]);
    expect(ids(folderChildren(FOLDERS, "work"))).toEqual(["archive", "clients"]);
    expect(folderChildren(FOLDERS, "acme")).toEqual([]);
  });

  it("sorts a reader's words in their own order — Hebrew too", () => {
    expect(folderChildren([folder("b", "בית"), folder("a", "אב")], null).map((one) => one.name)).toEqual(["אב", "בית"]);
  });

  it("sets a folder whose parent is gone, or is itself, at the top level", () => {
    expect(ids(folderChildren(BROKEN, null))).toEqual(["orphan", "self"]);
  });

  it("keeps an app's own fields", () => {
    const dated = [{ ...folder("a", "A"), savedAt: "2026-11-28" }];
    expect(folderChildren(dated, null)[0].savedAt).toBe("2026-11-28");
  });
});

describe("folderPath", () => {
  it("is the chain from the top level down to the folder", () => {
    expect(ids(folderPath(FOLDERS, "acme"))).toEqual(["work", "clients", "acme"]);
    expect(ids(folderPath(FOLDERS, "home"))).toEqual(["home"]);
  });

  it("is empty for an unknown folder, and starts at a folder whose parent is gone", () => {
    expect(folderPath(FOLDERS, "nowhere")).toEqual([]);
    expect(ids(folderPath(BROKEN, "orphan"))).toEqual(["orphan"]);
  });

  it("cuts a cycle where it closes", () => {
    expect(ids(folderPath(BROKEN, "loop-a"))).toEqual(["loop-b", "loop-a"]);
    expect(ids(folderPath(BROKEN, "self"))).toEqual(["self"]);
  });
});

describe("folderSubtree", () => {
  it("is the folder and everything under it", () => {
    expect([...folderSubtree(FOLDERS, "work")].sort()).toEqual(["acme", "archive", "clients", "work", "zenith"]);
    expect([...folderSubtree(FOLDERS, "acme")]).toEqual(["acme"]);
  });

  it("finishes over a cycle", () => {
    expect([...folderSubtree(BROKEN, "loop-a")].sort()).toEqual(["loop-a", "loop-b"]);
  });
});

describe("folderForest", () => {
  it("nests the tree by name at every level", () => {
    expect(branchIds(folderForest(FOLDERS))).toEqual(["home", ["work", ["archive", ["clients", ["acme", "zenith"]]]]]);
  });

  it("shows every folder of a half-broken list once — a cycle set at the top level, cut below its first folder", () => {
    expect(branchIds(folderForest(BROKEN))).toEqual(["orphan", "self", ["loop-a", ["loop-b"]]]);
  });

  it("is empty for no folders", () => {
    expect(folderForest([])).toEqual([]);
  });
});

describe("flattenFolders", () => {
  it("lists parents before children, each with its depth", () => {
    expect(flattenFolders(FOLDERS).map(({ folder: one, depth }) => `${depth}:${one.id}`)).toEqual([
      "0:home",
      "0:work",
      "1:archive",
      "1:clients",
      "2:acme",
      "2:zenith",
    ]);
  });

  it("holds every folder once, a cycle's too", () => {
    const flat = flattenFolders(BROKEN).map(({ folder: one }) => one.id);
    expect([...flat].sort()).toEqual(["loop-a", "loop-b", "orphan", "self"]);
  });
});

describe("recordsInFolder", () => {
  const RECORDS = [
    { id: "r1", folderId: "acme" },
    { id: "r2", folderId: null },
    { id: "r3", folderId: "work" },
    { id: "r4", folderId: "gone" },
    { id: "r5", folderId: "home" },
  ];

  it("is what is in the folder and in every folder beneath it, in the order given", () => {
    expect(recordsInFolder(RECORDS, FOLDERS, "work").map((record) => record.id)).toEqual(["r1", "r3"]);
    expect(recordsInFolder(RECORDS, FOLDERS, "clients").map((record) => record.id)).toEqual(["r1"]);
  });

  it("leaves out the unfiled — and a folder no longer there holds only what still names it", () => {
    expect(recordsInFolder(RECORDS, FOLDERS, "gone").map((record) => record.id)).toEqual(["r4"]);
    expect(recordsInFolder(RECORDS, FOLDERS, "home").map((record) => record.id)).toEqual(["r5"]);
  });
});
