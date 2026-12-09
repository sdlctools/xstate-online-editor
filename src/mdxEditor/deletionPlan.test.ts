import { describe, expect, it } from "vitest";

import { deletedFilesOf, deletionPlanOf } from "./deletionPlan";
import type { StorageFolder } from "./storageClient";

/*
  What deleting the lobby's picks takes: a folder whole, a folder inside a
  picked one with it, an article with its translations, an image alone —
  each file once.
*/

const folders: StorageFolder[] = [
  { path: "", files: ["get-started.he.mdx", "get-started.mdx"] },
  { path: "club", files: ["cover.png", "index.mdx", "night.he.mdx", "night.mdx"], others: ["notes.txt"] },
  { path: "club/winter", files: ["hall.jpg", "index.mdx"] },
  { path: "guides", files: ["printing.he.mdx", "printing.mdx", "photo.png"] },
];

describe("deletionPlanOf", () => {
  it("takes a folder whole, with the folders under it, and counts what goes with it", () => {
    const plan = deletionPlanOf(["folder:club", "folder:club/winter", "article:club/night.mdx"], folders);
    expect(plan.folders).toEqual(["club"]);
    expect(plan.inFolders).toEqual({
      articles: ["club/index.mdx", "club/night.he.mdx", "club/night.mdx", "club/winter/index.mdx"],
      images: ["club/cover.png", "club/winter/hall.jpg"],
      others: ["club/notes.txt"],
    });
    // The article inside the folder is the folder's, not counted twice.
    expect(plan.files).toEqual([]);
  });

  it("takes an article with its translations, a translation alone by itself, and an image alone", () => {
    expect(deletionPlanOf(["article:guides/printing.mdx", "image:guides/photo.png"], folders)).toMatchObject({
      articles: ["guides/printing.mdx"],
      translations: ["guides/printing.he.mdx"],
      images: ["guides/photo.png"],
      files: ["guides/printing.mdx", "guides/printing.he.mdx", "guides/photo.png"],
    });
    expect(deletionPlanOf(["article:get-started.he.mdx"], folders)).toMatchObject({ articles: ["get-started.he.mdx"], translations: [], files: ["get-started.he.mdx"] });
  });

  it("lists every file the plan deletes, inside its folders and out", () => {
    expect(deletedFilesOf(deletionPlanOf(["folder:club/winter", "article:get-started.mdx"], folders))).toEqual([
      "club/winter/index.mdx",
      "club/winter/hall.jpg",
      "get-started.mdx",
      "get-started.he.mdx",
    ]);
  });
});
