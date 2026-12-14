import { describe, expect, it } from "vitest";

import {
  addressOf,
  filePathProblem,
  freePath,
  isWithin,
  joinPath,
  lastSegment,
  moveProblem,
  normalPath,
  parentPath,
  pathProblem,
  segmentsOf,
  slugOf,
} from "./projectPaths";

describe("a path of the projects' tree", () => {
  it("is written one way: trimmed, `/`-separated, no empty part; the top is empty", () => {
    expect(segmentsOf(" team / drafts/ ")).toEqual(["team", "drafts"]);
    expect(normalPath(" team / drafts/ ")).toBe("team/drafts");
    expect(normalPath(undefined)).toBe("");
    expect(parentPath("team/drafts/starter")).toBe("team/drafts");
    expect(parentPath("starter")).toBe("");
    expect(lastSegment("team/drafts/starter")).toBe("starter");
    expect(joinPath("", "a")).toBe("a");
    expect(joinPath("team", "a")).toBe("team/a");
    expect(isWithin("team/a", "team")).toBe(true);
    expect(isWithin("team", "team")).toBe(true);
    expect(isWithin("teams/a", "team")).toBe(false);
  });

  it("is of plain names — what every file system takes — and at most 8 deep", () => {
    expect(pathProblem("team/drafts-2/starter.v1")).toBeNull();
    expect(pathProblem("")).toBe("empty");
    for (const bad of ["Team A", "שלי", ".hidden", "-dash", "a//b", "a/", "../x", "a/node_modules", "x".repeat(65)]) expect(pathProblem(bad), bad).toBe("invalid");
    expect(pathProblem(Array(8).fill("a").join("/"))).toBeNull();
    expect(pathProblem(Array(9).fill("a").join("/"))).toBe("tooDeep");
  });

  it("names a project's file only inside it, of a type a project holds, never its description", () => {
    expect(filePathProblem("lib/utils.ts")).toBeNull();
    expect(filePathProblem("README.md")).toBeNull();
    expect(filePathProblem("lib/project.json")).toBeNull();
    expect(filePathProblem(" ")).toBe("empty");
    for (const out of ["../x.ts", "/x.ts", "C:/x.ts", "a\\x.ts", "a//x.ts", "./x.ts"]) expect(filePathProblem(out), out).toBe("outside");
    expect(filePathProblem(".env.ts")).toBe("invalid");
    expect(filePathProblem("node_modules/x.js")).toBe("invalid");
    expect(filePathProblem("x.sh")).toBe("type");
    expect(filePathProblem("project.json")).toBe("reserved");
    expect(filePathProblem("agentic-state.json")).toBe("reserved");
  });
});

describe("an address", () => {
  it("names the project it starts with, and the rest is its file", () => {
    const projects = ["starter", "team/drafts/flow", "team/solo"];
    expect(addressOf(projects, "team/drafts/flow/lib/a.ts")).toEqual({ project: "team/drafts/flow", file: "lib/a.ts" });
    expect(addressOf(projects, "team/drafts/flow")).toEqual({ project: "team/drafts/flow", file: undefined });
    expect(addressOf(projects, "starter/main.ts")).toEqual({ project: "starter", file: "main.ts" });
    expect(addressOf(projects, "starters/main.ts")).toBeUndefined();
    expect(addressOf(projects, "team")).toBeUndefined();
  });
});

describe("a new name", () => {
  it("is made of words, and the first free one in its folder", () => {
    expect(slugOf("Starter: states, a guard (yours 2)")).toBe("starter-states-a-guard-yours-2");
    expect(slugOf("שלום")).toBe("project");
    const taken = new Set(["team/starter", "team/starter-2"]);
    expect(freePath("team", "starter", (path) => taken.has(path))).toBe("team/starter-3");
    expect(freePath("", "starter", (path) => taken.has(path))).toBe("starter");
  });
});

describe("a move", () => {
  const tree = { folders: ["team", "team/drafts", "deep/a/b/c/d/e"], projects: ["starter", "team/flow", "team/drafts/x"] };

  it("goes anywhere free, with what it holds", () => {
    expect(moveProblem("starter", "team/starter", tree)).toBeNull();
    expect(moveProblem("team", "archive/team", tree)).toBeNull();
  });

  it("never onto something, into itself, into a project, nor too deep for what it holds", () => {
    expect(moveProblem("starter", "starter", tree)).toBe("same");
    expect(moveProblem("starter", "team/flow", tree)).toBe("exists");
    expect(moveProblem("starter", "team", tree)).toBe("exists");
    expect(moveProblem("team", "team/drafts/team", tree)).toBe("intoItself");
    expect(moveProblem("starter", "team/flow/lib/starter", tree)).toBe("intoProject");
    expect(moveProblem("starter", "Bad Name", tree)).toBe("invalid");
    // `team` holds two levels: at seven deep it would hold a ninth.
    expect(moveProblem("team", Array(7).fill("x").join("/"), tree)).toBe("tooDeep");
    expect(moveProblem("team", Array(6).fill("x").join("/"), tree)).toBeNull();
  });
});
