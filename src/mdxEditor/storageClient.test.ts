import { describe, expect, it } from "vitest";

import { missingReferences, sizeOf, unsyncedFoldersOf, type StorageFolder } from "./storageClient";

/*
  The editor's side of its storage, the parts that need no server: which
  folders hold what git has not got, which files an article reads would not
  be beside it where it is saved, and a size in words.
*/

const FOLDERS: StorageFolder[] = [
  { path: "", files: ["index.mdx", "logo.png"] },
  { path: "guides", files: ["index.mdx", "cover.png"] },
  { path: "guides/deep", files: ["index.mdx"] },
];

describe("missingReferences", () => {
  it("reads each reference from the folder the article is saved in, as the build does", () => {
    expect(missingReferences(["./cover.png"], "guides", FOLDERS)).toEqual([]);
    expect(missingReferences(["./cover.png", "../logo.png"], "guides/deep", FOLDERS)).toEqual(["./cover.png", "../logo.png"]);
    expect(missingReferences(["../cover.png", "../../logo.png"], "guides/deep", FOLDERS)).toEqual([]);
    // A new folder holds nothing yet; a path out of the articles, or not relative, is never there.
    expect(missingReferences(["./cover.png"], "guides/new-one", FOLDERS)).toEqual(["./cover.png"]);
    expect(missingReferences(["../x.png", "/abs.png"], "", FOLDERS)).toEqual(["../x.png", "/abs.png"]);
  });
});

describe("unsyncedFoldersOf", () => {
  it("marks every folder above a file git has not got, the root too", () => {
    expect([...unsyncedFoldersOf([{ path: "guides/deep/a.mdx", state: "new" }])].sort()).toEqual(["", "guides", "guides/deep"]);
    expect([...unsyncedFoldersOf([])]).toEqual([]);
  });
});

describe("sizeOf", () => {
  it("says a size in bytes, kilobytes or megabytes", () => {
    expect(sizeOf(812)).toBe("812 B");
    expect(sizeOf(2048)).toBe("2.0 KB");
    expect(sizeOf(5.2 * 1024 * 1024)).toBe("5.2 MB");
  });
});
