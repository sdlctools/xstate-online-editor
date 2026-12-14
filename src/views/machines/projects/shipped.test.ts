import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { exampleFiles, EXAMPLES_DIR } from "../../../test/exampleFiles";
import { compileProject } from "../playground/compile";
import { DEFAULT_PROJECT_ID, LEGACY_EXAMPLE_IDS, SHIPPED_FOLDERS, SHIPPED_PROJECTS, shippedProjectById, shippedProjectsFrom } from "./shipped";

describe("the shipped examples", () => {
  it("are the projects of examples/, by path, in their folders", () => {
    expect(SHIPPED_PROJECTS.map((project) => project.id)).toEqual(["basics/starter", "orchestration/orchestrator", "runtime-v1/draft", "runtime-v2/draft"]);
    expect(SHIPPED_FOLDERS).toEqual(["basics", "orchestration", "runtime-v1", "runtime-v2"]);
    expect(shippedProjectById(DEFAULT_PROJECT_ID)?.files).toEqual(["main.ts", "agentSession.ts", "events.ts", "ids.ts", "permissions.ts", "station.ts"]);
    expect(shippedProjectById("runtime-v1/draft")?.files).toEqual(["main.ts", "agentSession.ts", "permissions.ts", "scripts.ts", "types.ts"]);
    expect(shippedProjectById("basics/starter")?.files).toEqual(["main.ts"]);
    // Titled in both languages by their project.json, kept whole.
    expect(shippedProjectById("runtime-v2/draft")?.title).toEqual({ en: "Draft: the station, gates and runs by request", he: "טיוטה: התחנה, השערים וריצות לפי בקשה" });
    expect(shippedProjectById("basics/starter")?.meta).toMatchObject({ title: { en: "Starter: states, a guard, a parent" } });
    for (const project of SHIPPED_PROJECTS) expect(project.title.he, project.id).toBeDefined();
  });

  it("load, through the app's glob, exactly the files on disk, and every one compiles", async () => {
    for (const project of SHIPPED_PROJECTS) {
      const files = await project.load();
      expect(files, project.id).toEqual(exampleFiles(project.id));
      expect(compileProject(files).ok, project.id).toBe(true);
    }
  });

  it("type-check with the repo's own tsc (examples/tsconfig.json, part of yarn build)", () => {
    const run = spawnSync(join(process.cwd(), "node_modules/.bin/tsc"), ["-p", join(EXAMPLES_DIR, "tsconfig.json"), "--pretty", "false"], { encoding: "utf8" });
    expect(`${run.stdout}${run.stderr}`).toBe("");
    expect(run.status).toBe(0);
  });

  it("map the examples' ids from before folders, and from before projects, to their paths", () => {
    expect(LEGACY_EXAMPLE_IDS.starter).toBe("basics/starter");
    expect(LEGACY_EXAMPLE_IDS["runtime-v2-draft"]).toBe("runtime-v2/draft");
    for (const path of Object.values(LEGACY_EXAMPLE_IDS)) expect(shippedProjectById(path), path).toBeDefined();
  });
});

describe("reading a tree of projects", () => {
  it("makes a project of each folder with a project.json at any depth, its files the rest, the entry first", async () => {
    const projects = shippedProjectsFrom(
      {
        "/examples/group/b/project.json": '{ "title": "Bee" }',
        "/examples/a/project.json": '{ "title": { "en": "A", "he": "א" }, "description": "first" }',
        "/examples/loose/project.json": "not json",
        // In a project's own folder: one of its files, no project.
        "/examples/a/lib/project.json": "{}",
      },
      {
        "/examples/group/b/main.ts": async () => "// b",
        "/examples/group/b/lib/x.ts": async () => "// x",
        "/examples/a/main.ts": async () => "// a",
        "/examples/none/main.ts": async () => "// no project.json: no project",
      },
    );
    expect(projects.map((p) => [p.id, p.title, p.files])).toEqual([
      ["a", { en: "A", he: "א" }, ["main.ts"]],
      ["group/b", { en: "Bee", he: "Bee" }, ["main.ts", "lib/x.ts"]],
      ["loose", { en: "loose", he: "loose" }, []],
    ]);
    expect(projects[0].description).toEqual({ en: "first" });
    expect(await projects[1].load()).toEqual({ "main.ts": "// b", "lib/x.ts": "// x" });
  });
});
