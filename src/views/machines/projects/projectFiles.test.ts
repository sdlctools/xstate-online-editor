import { describe, expect, it } from "vitest";

import {
  emptyFolders,
  folderNameProblem,
  foldersDiffer,
  projectFolders,
  renamedIn,
  withFolderRenamed,
  withoutFolder,
  cloneTitle,
  fileNameProblem,
  filesDiffer,
  orderedPaths,
  withDefaultExtension,
  withFile,
  without,
  withRenamed,
} from "./projectFiles";

const files = { "main.ts": "m", "station.ts": "s", "lib/utils.ts": "u" };

describe("a project's file names", () => {
  it("takes a relative path of plain segments ending in a file type a project holds", () => {
    for (const name of ["api.ts", "lib/deep/x.mts", "old.js", "x.mjs", "data.json", "  padded.ts  "]) expect(fileNameProblem(name, files), name).toBeNull();
    expect(fileNameProblem("", files)).toBe("empty");
    expect(fileNameProblem("   ", files)).toBe("empty");
    // As every place takes a name: nothing hidden, never node_modules (`projectPaths.ts`).
    for (const name of ["/abs.ts", "../up.ts", "a/../b.ts", "./x.ts", "a b.ts", "lib//x.ts", "ü.ts", ".ts", "lib/.ts", ".env.ts", "node_modules/x.ts"]) {
      expect(fileNameProblem(name, files), name).toBe("invalid");
    }
    for (const name of ["notes.md", "x", "lib/x."]) expect(fileNameProblem(name, files), name).toBe("extension");
    expect(fileNameProblem("project.json", files)).toBe("reserved");
    expect(fileNameProblem("agentic-state.json", files)).toBe("reserved");
    expect(fileNameProblem("station.ts", files)).toBe("taken");
    // A file being renamed may keep its own name; another's is still taken.
    expect(fileNameProblem("station.ts", files, "station.ts")).toBeNull();
    expect(fileNameProblem("main.ts", files, "station.ts")).toBe("taken");
  });
});

describe("a new file's name", () => {
  it("is a TypeScript file when it names no type, and as typed otherwise", () => {
    expect(withDefaultExtension("api")).toBe("api.ts");
    expect(withDefaultExtension("  lib/utils ")).toBe("lib/utils.ts");
    expect(withDefaultExtension("data.json")).toBe("data.json");
    expect(withDefaultExtension("notes.md")).toBe("notes.md");
    expect(withDefaultExtension("")).toBe("");
    expect(withDefaultExtension("lib/")).toBe("lib/");
    // The name it gives is judged as any other: `station` is taken once it is `station.ts`.
    expect(fileNameProblem(withDefaultExtension("station"), files)).toBe("taken");
  });
});

describe("a clone's file operations", () => {
  it("adds, renames and deletes a file, the entry kept whatever is asked", () => {
    expect(withFile(files, "api.ts")).toEqual({ ...files, "api.ts": "" });
    expect(withRenamed(files, "station.ts", "gateway.ts")).toEqual({ "main.ts": "m", "gateway.ts": "s", "lib/utils.ts": "u" });
    expect(withRenamed(files, "main.ts", "index.ts")).toEqual(files);
    expect(without(files, "lib/utils.ts")).toEqual({ "main.ts": "m", "station.ts": "s" });
    expect(without(files, "main.ts")).toEqual(files);
  });

  it("tells files that differ (a text, a file added or gone) from files that don't", () => {
    expect(filesDiffer(files, { ...files })).toBe(false);
    expect(filesDiffer(files, { ...files, "main.ts": "changed" })).toBe(true);
    expect(filesDiffer(files, withFile(files, "x.ts"))).toBe(true);
    expect(filesDiffer(files, without(files, "station.ts"))).toBe(true);
    expect(filesDiffer(withRenamed(files, "station.ts", "s.ts"), files)).toBe(true);
  });

  it("lists the entry first, then the paths in order", () => {
    expect(orderedPaths(["b.ts", "main.ts", "a/z.ts", "a.ts"])).toEqual(["main.ts", "a.ts", "a/z.ts", "b.ts"]);
  });
});

describe("a clone's title", () => {
  const named = (n: number) => (n === 1 ? "Starter (yours)" : `Starter (yours ${n})`);

  it("is the first of (yours), (yours 2), … that no project has", () => {
    expect(cloneTitle([], named)).toBe("Starter (yours)");
    expect(cloneTitle(["Starter (yours)"], named)).toBe("Starter (yours 2)");
    expect(cloneTitle(["Starter (yours)", "Starter (yours 2)", "Other"], named)).toBe("Starter (yours 3)");
    // A gap is filled.
    expect(cloneTitle(["Starter (yours 2)"], named)).toBe("Starter (yours)");
  });
});

describe("a project's own folders", () => {
  const files = { "main.ts": "", "lib/utils.ts": "", "lib/guards/auth.ts": "" };

  it("are those its files are in, those it keeps, and every one on the way", () => {
    expect(projectFolders(Object.keys(files))).toEqual(["lib", "lib/guards"]);
    expect(projectFolders(Object.keys(files), ["docs/drafts", "lib"])).toEqual(["docs", "docs/drafts", "lib", "lib/guards"]);
    expect(projectFolders(["main.ts"])).toEqual([]);
  });

  it("are kept as what the files can't say: the empty ones, the deepest of each line", () => {
    expect(emptyFolders(Object.keys(files), ["lib", "lib/guards"])).toEqual([]);
    expect(emptyFolders(Object.keys(files), ["docs", "docs/drafts", "lib", "lib/guards", "lib/guards/old", "tests"])).toEqual(["docs/drafts", "lib/guards/old", "tests"]);
    // A folder emptied of its files stays, kept now.
    expect(emptyFolders(["main.ts"], projectFolders(Object.keys(files)))).toEqual(["lib/guards"]);
    expect(foldersDiffer(["a"], ["a"])).toBe(false);
    expect(foldersDiffer(["a"], ["b"])).toBe(true);
    expect(foldersDiffer(undefined, [])).toBe(false);
  });

  it("go with their files", () => {
    expect(withoutFolder(files, "lib/guards")).toEqual({ "main.ts": "", "lib/utils.ts": "" });
    expect(withoutFolder(files, "lib")).toEqual({ "main.ts": "" });
  });

  it("are renamed with everything in them, a folder of a similar name left alone", () => {
    expect(renamedIn("lib", "lib", "src")).toBe("src");
    expect(renamedIn("lib/guards/auth.ts", "lib", "src")).toBe("src/guards/auth.ts");
    expect(renamedIn("library/x.ts", "lib", "src")).toBe("library/x.ts");
    expect(renamedIn("lib/utils.ts", "lib/guards", "lib/checks")).toBe("lib/utils.ts");
    expect(withFolderRenamed({ ...files, "library/x.ts": "x" }, "lib", "src")).toEqual({ "main.ts": "", "src/utils.ts": "", "src/guards/auth.ts": "", "library/x.ts": "x" });
  });

  it("are named as files' folders are, never over a file or a folder there", () => {
    const folders = projectFolders(Object.keys(files));
    expect(folderNameProblem("", files, folders)).toBe("empty");
    expect(folderNameProblem("Bad Name", files, folders)).toBe("invalid");
    expect(folderNameProblem("node_modules", files, folders)).toBe("invalid");
    expect(folderNameProblem("main.ts/x", files, folders)).toBe("invalid");
    expect(folderNameProblem("lib", files, folders)).toBe("taken");
    expect(folderNameProblem("main.ts", files, folders)).toBe("taken");
    expect(folderNameProblem("project.json", files, folders)).toBe("taken");
    expect(folderNameProblem("lib/new", files, folders)).toBeNull();
    expect(folderNameProblem("docs/drafts", files, folders)).toBeNull();
  });
});
