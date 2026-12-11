import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import i18n from "../../../i18n";
import { exampleFiles, EXAMPLES_DIR } from "../../../test/exampleFiles";
import { MACHINES } from "../machineData";
import { compileProject } from "../playground/compile";
import { EXAMPLE_GROUPS, LEGACY_EXAMPLE_IDS, parseProjectMeta, SHIPPED_PROJECTS, shippedProjectById, shippedProjectsFrom } from "./shipped";

describe("the shipped examples", () => {
  it("are the folders of app/examples, in their groups' order, then one project per Settle machine", () => {
    expect(SHIPPED_PROJECTS.map((project) => [project.id, project.group])).toEqual([
      ["runtime-v2", "runtimeV2"],
      ["runtime-v1", "runtimeV1"],
      ["starter", "basics"],
      ["orchestrator", "orchestration"],
      ...MACHINES.map((m) => [`settle-${m.id}`, "settle"]),
    ]);
    expect(shippedProjectById("runtime-v2")?.files).toEqual(["main.ts", "agentSession.ts", "events.ts", "ids.ts", "permissions.ts", "station.ts"]);
    expect(shippedProjectById("runtime-v1")?.files).toEqual(["main.ts", "agentSession.ts", "permissions.ts", "scripts.ts", "types.ts"]);
    expect(shippedProjectById("starter")?.files).toEqual(["main.ts"]);
    // Titled in both languages by their settle.json; the groups named in both catalogs.
    expect(shippedProjectById("runtime-v2")?.title).toEqual({ en: "Draft: the station, gates and runs by request", he: "טיוטה: התחנה, השערים וריצות לפי בקשה" });
    for (const project of SHIPPED_PROJECTS.filter((p) => p.group !== "settle")) expect(project.title.he, project.id).toBeDefined();
    for (const lng of ["en", "he"]) for (const key of Object.values(EXAMPLE_GROUPS)) expect(i18n.exists(key, { lng }), `${lng} ${key}`).toBe(true);
  });

  it("load, through the app's glob, exactly the files on disk, and every one compiles", async () => {
    for (const project of SHIPPED_PROJECTS.filter((p) => p.group !== "settle")) {
      const files = await project.load();
      expect(files, project.id).toEqual(exampleFiles(project.id));
      expect(compileProject(files!).ok, project.id).toBe(true);
    }
  });

  it("load each Settle machine as its one generated file", async () => {
    const [first] = SHIPPED_PROJECTS.filter((p) => p.group === "settle");
    if (first === undefined) return;
    const files = await first.load();
    expect(Object.keys(files!)).toEqual(["main.ts"]);
    expect(compileProject(files!).ok).toBe(true);
  });

  it("type-check with the repo's own tsc (examples/tsconfig.json, part of yarn build)", () => {
    const run = spawnSync(join(process.cwd(), "node_modules/.bin/tsc"), ["-p", join(EXAMPLES_DIR, "tsconfig.json"), "--pretty", "false"], { encoding: "utf8" });
    expect(`${run.stdout}${run.stderr}`).toBe("");
    expect(run.status).toBe(0);
  });

  it("map the examples' ids from before projects to their projects", () => {
    expect(LEGACY_EXAMPLE_IDS).toEqual({ "runtime-v2-draft": "runtime-v2", "runtime-v1-draft": "runtime-v1" });
    for (const id of Object.values(LEGACY_EXAMPLE_IDS)) expect(shippedProjectById(id)).toBeDefined();
  });
});

describe("reading a folder of projects", () => {
  it("makes a project of each folder with a settle.json, its files the rest, the entry first", async () => {
    const projects = shippedProjectsFrom(
      {
        "/examples/b/settle.json": '{ "title": "Bee", "group": "basics" }',
        "/examples/a/settle.json": '{ "title": { "en": "A", "he": "א" }, "description": "first", "group": "runtimeV2" }',
        "/examples/loose/settle.json": "not json",
      },
      {
        "/examples/b/main.ts": async () => "// b",
        "/examples/b/lib/x.ts": async () => "// x",
        "/examples/a/main.ts": async () => "// a",
        "/examples/none/main.ts": async () => "// no settle.json: no project",
      },
    );
    // Ungrouped first (straight under Examples), then by group.
    expect(projects.map((p) => [p.id, p.title, p.group, p.files])).toEqual([
      ["loose", { en: "loose" }, undefined, []],
      ["a", { en: "A", he: "א" }, "runtimeV2", ["main.ts"]],
      ["b", { en: "Bee" }, "basics", ["main.ts", "lib/x.ts"]],
    ]);
    expect(projects[1].description).toEqual({ en: "first" });
    expect(await projects[2].load()).toEqual({ "main.ts": "// b", "lib/x.ts": "// x" });
  });

  it("reads a settle.json leniently: an unknown group is none, a title without English is the folder's name", () => {
    expect(parseProjectMeta('{ "title": { "he": "רק" }, "group": "elsewhere" }', "dir")).toEqual({ title: { en: "dir" } });
  });
});
