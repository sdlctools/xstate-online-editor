import { describe, expect, it } from "vitest";

import {
  cloneTitle,
  fileNameProblem,
  filesDiffer,
  folderPathProblem,
  lastSegment,
  normalFolder,
  orderedPaths,
  parentFolder,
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
    for (const name of ["/abs.ts", "../up.ts", "a/../b.ts", "./x.ts", "a b.ts", "lib//x.ts", "ü.ts"]) expect(fileNameProblem(name, files), name).toBe("invalid");
    for (const name of ["notes.md", "x", ".ts", "lib/.ts"]) expect(fileNameProblem(name, files), name).toBe("extension");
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

describe("a folder of projects", () => {
  it("is written one way: trimmed, `/`-separated, no empty part; the top is empty", () => {
    expect(normalFolder(" team / drafts/ ")).toBe("team/drafts");
    expect(normalFolder("")).toBe("");
    expect(normalFolder(undefined)).toBe("");
    expect(parentFolder("team/drafts/starter")).toBe("team/drafts");
    expect(parentFolder("starter")).toBe("");
    expect(lastSegment("team/drafts/starter")).toBe("starter");
  });

  it("takes the reader's words in the browser, plain names on disk, and so many folders deep", () => {
    expect(folderPathProblem("", false)).toBeNull();
    expect(folderPathProblem("Team A/שלי", false)).toBeNull();
    expect(folderPathProblem(`a${"\u0007"}b`, false)).toBe("invalid");
    expect(folderPathProblem("x".repeat(65), false)).toBe("invalid");
    expect(folderPathProblem(Array(8).fill("a").join("/"), false)).toBeNull();
    expect(folderPathProblem(Array(9).fill("a").join("/"), false)).toBe("tooDeep");
    expect(folderPathProblem("team/drafts-2", true)).toBeNull();
    expect(folderPathProblem("Team A", true)).toBe("invalid");
    expect(folderPathProblem(".hidden", true)).toBe("invalid");
    expect(folderPathProblem("a/node_modules", true)).toBe("invalid");
    // On disk the project's own folder counts too.
    expect(folderPathProblem(Array(7).fill("a").join("/"), true)).toBeNull();
    expect(folderPathProblem(Array(8).fill("a").join("/"), true)).toBe("tooDeep");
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
