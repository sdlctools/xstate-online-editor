import { describe, expect, it } from "vitest";

import { allFolders, folderContents, isFolderOf } from "./folderContents";

const tree = {
  folders: ["archive", "team/empty"],
  projects: ["starter", "team/drafts/flow", "team/drafts/order", "team/review", "zeta/deep/down/one"],
};

describe("folderContents", () => {
  it("knows every folder: those the tree has, and those on the way to a project", () => {
    expect([...allFolders(tree)].sort()).toEqual(["archive", "team", "team/drafts", "team/empty", "zeta", "zeta/deep", "zeta/deep/down"]);
  });

  it("tells a folder from a project, or a path in one, or nothing at all; the top is always one", () => {
    expect(isFolderOf(tree, "")).toBe(true);
    expect(isFolderOf({ folders: [], projects: [] }, "")).toBe(true);
    expect(isFolderOf(tree, "team")).toBe(true);
    expect(isFolderOf(tree, "zeta/deep")).toBe(true);
    expect(isFolderOf(tree, "archive")).toBe(true);
    expect(isFolderOf(tree, "starter")).toBe(false);
    expect(isFolderOf(tree, "team/review/lib")).toBe(false);
    expect(isFolderOf(tree, "nowhere")).toBe(false);
  });

  it("lists the top's folders and projects, one level down, by name", () => {
    expect(folderContents(tree, "")).toEqual({
      folders: [
        { path: "archive", name: "archive", folders: 0, projects: 0, inside: [] },
        { path: "team", name: "team", folders: 2, projects: 3, inside: ["team/drafts/flow", "team/drafts/order", "team/review"] },
        { path: "zeta", name: "zeta", folders: 1, projects: 1, inside: ["zeta/deep/down/one"] },
      ],
      projects: ["starter"],
    });
  });

  it("lists a folder's own: its folders (counting what is in them at any depth) and its projects", () => {
    expect(folderContents(tree, "team")).toEqual({
      folders: [
        { path: "team/drafts", name: "drafts", folders: 0, projects: 2, inside: ["team/drafts/flow", "team/drafts/order"] },
        { path: "team/empty", name: "empty", folders: 0, projects: 0, inside: [] },
      ],
      projects: ["team/review"],
    });
    expect(folderContents(tree, "team/drafts")).toEqual({ folders: [], projects: ["team/drafts/flow", "team/drafts/order"] });
    expect(folderContents(tree, "archive")).toEqual({ folders: [], projects: [] });
  });

  it("answers null for no folder", () => {
    expect(folderContents(tree, "starter")).toBeNull();
    expect(folderContents(tree, "nowhere")).toBeNull();
  });
});
