import { describe, expect, it } from "vitest";

import { loadEveryFile, loadProject, normalizePath, resolveImport } from "./loader";

/** A small allow-list: one bare module, named as a package would be. */
const MODULES = { lib: { answer: 42 } };

const load = (files: Record<string, string>, entry?: string) => loadProject(files, MODULES, entry);
const exportsOf = (files: Record<string, string>) => {
  const result = load(files);
  if (!result.ok) throw new Error(`expected exports: ${result.error.message}`);
  return result.exports;
};

describe("resolving an import", () => {
  const files = {
    "main.ts": "",
    "station.ts": "",
    "agents.mts": "",
    "data.json": "{}",
    "old.js": "",
    "lib/index.ts": "",
    "lib/utils.ts": "",
    "lib/deep/x.ts": "",
    "only/index.js": "",
  };
  const resolve = (from: string, specifier: string) => resolveImport(from, specifier, files);

  it("finds a file as Node and Vite do: as written, .js for .ts, with .ts or .js added, a folder's index", () => {
    expect(resolve("main.ts", "./station")).toEqual({ ok: true, path: "station.ts" });
    expect(resolve("main.ts", "./station.ts")).toEqual({ ok: true, path: "station.ts" });
    expect(resolve("main.ts", "./station.js")).toEqual({ ok: true, path: "station.ts" });
    expect(resolve("main.ts", "./agents.mjs")).toEqual({ ok: true, path: "agents.mts" });
    expect(resolve("main.ts", "./data.json")).toEqual({ ok: true, path: "data.json" });
    expect(resolve("main.ts", "./old")).toEqual({ ok: true, path: "old.js" });
    expect(resolve("main.ts", "./lib")).toEqual({ ok: true, path: "lib/index.ts" });
    expect(resolve("main.ts", "./only")).toEqual({ ok: true, path: "only/index.js" });
  });

  it("goes from the importer's folder, `..` up to the project's folder and no further", () => {
    expect(resolve("lib/utils.ts", "./deep/x")).toEqual({ ok: true, path: "lib/deep/x.ts" });
    expect(resolve("lib/deep/x.ts", "../utils")).toEqual({ ok: true, path: "lib/utils.ts" });
    expect(resolve("lib/deep/x.ts", "../../station")).toEqual({ ok: true, path: "station.ts" });
    expect(resolve("lib/utils.ts", ".")).toEqual({ ok: true, path: "lib/index.ts" });
    expect(resolve("lib/utils.ts", "../../station")).toEqual({ ok: false, reason: "outside" });
    expect(resolve("main.ts", "../main")).toEqual({ ok: false, reason: "outside" });
    expect(resolve("main.ts", "/station")).toEqual({ ok: false, reason: "outside" });
    expect(resolve("main.ts", "./nothing")).toEqual({ ok: false, reason: "notFound" });
    expect(resolve("main.ts", "./data")).toEqual({ ok: false, reason: "notFound" });
  });

  it("normalises a path, refusing one that climbs out", () => {
    expect(normalizePath("a/./b/../c")).toBe("a/c");
    expect(normalizePath("a/../..")).toBeNull();
  });
});

describe("loading a project", () => {
  it("runs the entry and what it imports, each file once, its exports shared", () => {
    const out = exportsOf({
      "main.ts": 'import { count } from "./counter";\nimport { twice } from "./lib/twice";\nimport data from "./data.json";\nexport const result = [count(), twice(), data.n];',
      "counter.ts": "let n = 0;\nexport const count = () => ++n;",
      "lib/twice.ts": 'import { count } from "../counter";\nexport const twice = () => count() * 10;',
      "data.json": '{ "n": 7 }',
    });
    // One counter module for both importers: 1, then 2 × 10.
    expect(out.result).toEqual([1, 20, 7]);
  });

  it("strips the types and offers the allow-list's bare modules", () => {
    const out = exportsOf({
      "main.ts": 'import type { Shape } from "./types";\nimport { answer } from "lib";\nexport const value: Shape = { answer };',
      "types.ts": "export type Shape = { answer: number };",
    });
    expect(out.value).toEqual({ answer: 42 });
  });

  it("handles a cycle as CommonJS does: the importer's exports as they are, its names read when used", () => {
    const out = exportsOf({
      "main.ts": 'import { b, fromA } from "./b";\nexport const a = "A";\nexport const result = [b, fromA()];',
      "b.ts": 'import { a } from "./main";\nexport const b = "B saw " + String(a);\nexport const fromA = () => a;',
    });
    // While b ran, main's `a` was not set yet; called later, it is.
    expect(out.result).toEqual(["B saw undefined", "A"]);
  });

  it("refuses a bare module the allow-list doesn't offer, at the import's place", () => {
    expect(load({ "main.ts": 'import { a } from "./a";', "a.ts": '// a\nimport lodash from "lodash";\nexport const a = lodash;' })).toEqual({
      ok: false,
      error: { kind: "badImport", message: 'Cannot import "lodash" here', module: "lodash", file: "a.ts", line: 2, column: 20 },
    });
  });

  it("refuses an import outside the project, and names an import that finds no file", () => {
    expect(load({ "main.ts": 'export * from "../secret";' })).toMatchObject({ ok: false, error: { kind: "outside", module: "../secret", file: "main.ts", line: 1, column: 15 } });
    expect(load({ "main.ts": "\n\nimport './nowhere';" })).toMatchObject({ ok: false, error: { kind: "notFound", module: "./nowhere", file: "main.ts", line: 3, column: 8 } });
  });

  it("reports a syntax error in the file it is in, at its line and column", () => {
    expect(load({ "main.ts": 'import "./broken";', "broken.ts": "const ok = 1;\nconst x = ;\n" })).toMatchObject({
      ok: false,
      error: { kind: "raw", file: "broken.ts", line: 2, column: 12 },
    });
  });

  it("reports a throw while importing at the frame in the project's own file", () => {
    const result = load({ "main.ts": 'import { a } from "./a";\nexport const b = a;', "a.ts": "export const a = 1;\n\nthrow new Error(\"no\");\n" });
    expect(result).toMatchObject({ ok: false, error: { kind: "raw", message: "no", file: "a.ts", line: 3, column: 7 } });
    // A throw from inside a function the project calls: still its own line.
    expect(load({ "main.ts": "const f = () => {\n  null.x;\n};\nf();" })).toMatchObject({ ok: false, error: { kind: "raw", file: "main.ts", line: 2 } });
  });

  it("reports bad JSON in its file, and an entry that isn't there", () => {
    expect(load({ "main.ts": 'import "./d.json";', "d.json": '{\n  "a": 1,\n}' })).toMatchObject({ ok: false, error: { kind: "raw", file: "d.json", line: 3, column: 1 } });
    expect(load({ "other.ts": "" })).toMatchObject({ ok: false, error: { kind: "noEntry", file: "main.ts" } });
    expect(load({ "app.ts": "export const x = 1;" }, "app.ts")).toMatchObject({ ok: true, exports: { x: 1 } });
  });
});

describe("loading every file of a project", () => {
  it("runs the entry first, then every other file once, in one cache, the files in the order they finished", () => {
    const files = {
      "main.ts": 'import { a } from "./a";\nexport const m = a;',
      "a.ts": "export const a = { made: 1 };",
      "b.ts": 'import { a } from "./a";\nexport const b = a;',
      "data.json": '{ "x": 1 }',
    };
    const result = loadEveryFile(files, MODULES);
    expect(result.entry).toMatchObject({ ok: true, exports: { m: { made: 1 } } });
    expect([...result.files.keys()]).toEqual(["a.ts", "main.ts", "b.ts", "data.json"]);
    const exportsOf = (path: string) => (result.files.get(path) as { ok: true; exports: Record<string, unknown> }).exports;
    // b.ts's `a` is the very object the entry's is: a.ts ran once.
    expect(exportsOf("b.ts").b).toBe(exportsOf("main.ts").m);
    expect(exportsOf("data.json")).toEqual({ x: 1 });
  });

  it("gives a file that fails its own error, the entry's staying the project's, and runs the rest", () => {
    const result = loadEveryFile(
      {
        "main.ts": "export const ok = 1;",
        "bad.ts": 'throw new Error("bad");',
        "uses.ts": 'import "./bad";\nexport const u = 1;',
        "late.ts": "export const late = 2;",
      },
      MODULES,
    );
    expect(result.entry).toMatchObject({ ok: true, exports: { ok: 1 } });
    expect(result.files.get("bad.ts")).toMatchObject({ ok: false, error: { kind: "raw", message: "bad", file: "bad.ts" } });
    // bad.ts left the cache when it threw: uses.ts runs it again, and fails on it.
    expect(result.files.get("uses.ts")).toMatchObject({ ok: false, error: { message: "bad", file: "bad.ts" } });
    expect(result.files.get("late.ts")).toMatchObject({ ok: true, exports: { late: 2 } });
  });

  it("still runs the other files when the entry fails, or is not there", () => {
    const failing = loadEveryFile({ "main.ts": 'import "./nothing";', "x.ts": "export const x = 1;" }, MODULES);
    expect(failing.entry).toMatchObject({ ok: false, error: { kind: "notFound", file: "main.ts" } });
    expect(failing.files.get("main.ts")).toMatchObject({ ok: false });
    expect(failing.files.get("x.ts")).toMatchObject({ ok: true, exports: { x: 1 } });
    const none = loadEveryFile({ "x.ts": "export const x = 1;" }, MODULES);
    expect(none.entry).toMatchObject({ ok: false, error: { kind: "noEntry" } });
    expect([...none.files.keys()]).toEqual(["x.ts"]);
  });
});
