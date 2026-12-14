/*
  Runs on jsdom like every test (`src/test/setup.ts` needs a window), but touches only Node: the real file system and a
  real `node:http` server, called with Node's own `fetch`.
*/
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  changeNotifier,
  checkFilePath,
  createStorageHandler,
  createWriteLog,
  ECHO_MS,
  filesOf,
  listProjects,
  localFolderOf,
  localFolderStaysOut,
  localProjectsStorage,
  MAX_BODY_BYTES,
  mountLocalFolder,
  type LocalFolderServer,
  MAX_FILE_BYTES,
  storageMiddleware,
  type LocalChange,
  type StorageRequest,
} from "./localProjectsStorage.ts";

/*
  The Local folder's storage (`plugins/localProjectsStorage.ts`), against a temporary folder: the path guard that
  keeps every write in its project (symlinks included), who it answers — its own origin on loopback only — its routes
  and conflicts; the watcher's side, which sends the reader's changes and not its own; once behind node:http for real,
  as the dev server's middleware runs it; and the build's check that none of it ships.
*/

let work: string;
let root: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "xstate-online-editor-local-"));
  root = join(work, "projects");
  mkdirSync(join(root, "starter", "lib"), { recursive: true });
  writeFileSync(join(root, "starter", "project.json"), '{ "title": "Starter", "group": "basics" }\n');
  writeFileSync(join(root, "starter", "main.ts"), "export const machine = 1;\n");
  writeFileSync(join(root, "starter", "lib", "util.ts"), "export const x = 1;\n");
  writeFileSync(join(root, "starter", "notes.txt"), "not a project file");
  // A project with no description: its folder's name is its title.
  mkdirSync(join(root, "bare"));
  writeFileSync(join(root, "bare", "main.ts"), "export const machine = 2;\n");
  // Not projects: no main.ts, no project.json; a hidden folder.
  mkdirSync(join(root, "scratch"));
  writeFileSync(join(root, "scratch", "a.ts"), "x");
  mkdirSync(join(root, ".cache"));
  mkdirSync(join(work, "outside"));
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

const LOCAL = { host: "127.0.0.1:8892", origin: "http://127.0.0.1:8892" };
const request = (method: string, url: string, body?: unknown, extra: Partial<StorageRequest> = {}): StorageRequest => ({
  method,
  url,
  ...(body === undefined ? {} : { contentType: "application/json", body: JSON.stringify(body) }),
  ...LOCAL,
  ...extra,
});
const get = (url: string, extra: Partial<StorageRequest> = {}): StorageRequest => ({ method: "GET", url, host: LOCAL.host, fetchSite: "same-origin", ...extra });
const put = (body: unknown, extra: Partial<StorageRequest> = {}) => request("PUT", "/files", body, extra);
const read = (path: string) => readFileSync(join(root, ...path.split("/")), "utf8");
const bodyOf = (response: { body?: string }) => JSON.parse(response.body ?? "") as Record<string, unknown>;
const pathRefusal = (path: unknown) => {
  try {
    checkFilePath(path);
  } catch (error) {
    return (error as Error).message;
  }
  return undefined;
};

describe("the path guard", () => {
  it("takes a project file at any depth, of the types a project holds", () => {
    expect(checkFilePath("main.ts")).toEqual(["main.ts"]);
    expect(checkFilePath("lib/deep/util.mts")).toEqual(["lib", "deep", "util.mts"]);
    for (const name of ["a.ts", "a.tsx", "a.mts", "a.js", "a.mjs", "data.json", "README.md", "_x-y.v2.ts"]) expect(pathRefusal(name), name).toBeUndefined();
  });

  it("refuses a path that leaves the project — up, absolute, a drive, a backslash, NUL, an empty part", () => {
    expect(pathRefusal("../outside/x.ts")).toMatch(/leaves the project's folder/);
    expect(pathRefusal("lib/../../x.ts")).toMatch(/leaves the project's folder/);
    expect(pathRefusal("./x.ts")).toMatch(/leaves the project's folder/);
    expect(pathRefusal("/etc/x.ts")).toMatch(/absolute/);
    expect(pathRefusal(join(work, "outside", "x.ts"))).toMatch(/absolute/);
    expect(pathRefusal("C:/x.ts")).toMatch(/absolute/);
    expect(pathRefusal("lib\\x.ts")).toMatch(/use \//);
    expect(pathRefusal("lib/x\0.ts")).toMatch(/use \//);
    expect(pathRefusal("lib//x.ts")).toMatch(/empty folder/);
    expect(pathRefusal("")).toBe("No file path.");
    expect(pathRefusal(3)).toBe("No file path.");
  });

  it("refuses other types, hidden parts, node_modules, odd names and the project's own description", () => {
    for (const path of ["x.sh", "x.ts.txt", "x.html", "package.lock", "x"]) expect(pathRefusal(path), path).toMatch(/only .ts, .tsx/);
    expect(pathRefusal(".git/config.json")).toMatch(/not a plain name/);
    expect(pathRefusal(".env.ts")).toMatch(/not a plain name/);
    expect(pathRefusal("node_modules/x/index.js")).toMatch(/never node_modules/);
    expect(pathRefusal("my file.ts")).toMatch(/not a plain name/);
    expect(pathRefusal("project.json")).toMatch(/describes the project/);
    // In a sub-folder it is just a JSON file.
    expect(pathRefusal("lib/project.json")).toBeUndefined();
  });
});

describe("listing and reading", () => {
  it("lists every project by id — a folder with project.json or main.ts — with its title and files", () => {
    expect(listProjects(root)).toEqual([
      { id: "bare", files: ["main.ts"] },
      { id: "starter", title: "Starter", files: ["lib/util.ts", "main.ts"] },
    ]);
  });

  it("never lists through a link, a hidden file or node_modules, and takes an { en } title", () => {
    symlinkSync(join(work, "outside"), join(root, "starter", "linked"));
    writeFileSync(join(work, "outside", "secret.ts"), "x");
    symlinkSync(join(work, "outside", "secret.ts"), join(root, "starter", "pointer.ts"));
    mkdirSync(join(root, "starter", "node_modules", "pkg"), { recursive: true });
    writeFileSync(join(root, "starter", "node_modules", "pkg", "index.js"), "x");
    writeFileSync(join(root, "starter", ".hidden.ts"), "x");
    // A project folder that is a link is no project here.
    mkdirSync(join(work, "outside", "elsewhere"));
    writeFileSync(join(work, "outside", "elsewhere", "main.ts"), "x");
    symlinkSync(join(work, "outside", "elsewhere"), join(root, "elsewhere"));
    writeFileSync(join(root, "bare", "project.json"), '{ "title": { "en": "Bare", "he": "חשוף" } }');
    expect(filesOf(join(root, "starter"))).toEqual(["lib/util.ts", "main.ts"]);
    expect(listProjects(root).map(({ id, title }) => ({ id, title }))).toEqual([
      { id: "bare", title: "Bare" },
      { id: "starter", title: "Starter" },
    ]);
  });

  it("answers GET /projects with the folder, and GET /projects/:id with the files' text", () => {
    const handle = createStorageHandler({ root });
    const list = handle(get("/projects"));
    expect(list.status).toBe(200);
    expect(bodyOf(list)).toMatchObject({ dir: root, projects: [{ id: "bare" }, { id: "starter" }] });
    const one = handle(get("/projects/starter"));
    expect(bodyOf(one)).toEqual({ id: "starter", title: "Starter", files: { "lib/util.ts": "export const x = 1;\n", "main.ts": "export const machine = 1;\n" } });
    // Too large to edit: left out.
    writeFileSync(join(root, "bare", "big.json"), "x".repeat(MAX_FILE_BYTES + 1));
    expect(Object.keys(bodyOf(handle(get("/projects/bare"))).files as object)).toEqual(["main.ts"]);
    expect(handle(get("/projects/scratch")).status).toBe(404);
    expect(handle(get("/projects/nowhere")).status).toBe(404);
    expect(handle(get("/projects/..")).status).toBe(400);
    expect(handle(get("/projects/%2e%2e")).status).toBe(400);
    expect(handle(get("/projects/%zz")).status).toBe(400);
  });
});

describe("who it answers", () => {
  it("answers its own page — a same-origin read with no Origin, a write with its own — and sends no CORS header", () => {
    const handle = createStorageHandler({ root });
    const list = handle(get("/projects"));
    expect(list.status).toBe(200);
    expect(Object.keys(list.headers).some((name) => name.startsWith("Access-Control"))).toBe(false);
    expect(handle(put({ project: "starter", path: "fresh.ts", content: "x" })).status).toBe(201);
    expect(handle(put({ project: "starter", path: "other.ts", content: "x" }, { host: "localhost:8893", origin: "http://localhost:8893" })).status).toBe(201);
    expect(handle(get("/projects", { host: "[::1]:8892" })).status).toBe(200);
  });

  it("refuses another site's page — reads, writes and preflights — even on another loopback port", () => {
    const handle = createStorageHandler({ root });
    for (const origin of ["https://example.com", "http://127.0.0.1:8893", "http://localhost:8892", "null", "file://"]) {
      expect(handle(get("/projects", { origin })).status, origin).toBe(403);
      expect(handle({ method: "OPTIONS", url: "/files", host: LOCAL.host, origin }).status, origin).toBe(403);
      expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { origin })).status, origin).toBe(403);
    }
    expect(handle(get("/projects", { fetchSite: "cross-site" })).status).toBe(403);
    expect(handle(get("/projects", { fetchSite: "same-site" })).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { fetchSite: "same-site" })).status).toBe(403);
    expect(existsSync(join(root, "starter", "x.ts"))).toBe(false);
  });

  it("refuses a host that is not loopback (DNS rebinding), a write with no Origin, and a write that is not JSON", () => {
    const handle = createStorageHandler({ root });
    expect(handle(get("/projects", { host: "attacker.example:8892" })).status).toBe(403);
    expect(handle(get("/projects", { host: "attacker.example:8892", origin: "http://attacker.example:8892" })).status).toBe(403);
    expect(handle({ method: "GET", url: "/projects" }).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { origin: undefined })).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { contentType: "text/plain" })).status).toBe(415);
    expect(handle(request("DELETE", "/files", { project: "starter", paths: ["main.ts"] }, { contentType: "application/x-www-form-urlencoded" })).status).toBe(415);
    expect(handle(request("POST", "/projects", { id: "x", title: "X", files: {} }, { contentType: "multipart/form-data" })).status).toBe(415);
    expect(handle(request("DELETE", "/projects/starter", {}, { contentType: "text/plain" })).status).toBe(415);
    expect(existsSync(join(root, "starter", "x.ts"))).toBe(false);
    expect(existsSync(join(root, "starter", "main.ts"))).toBe(true);
    expect(existsSync(join(root, "x"))).toBe(false);
  });
});

describe("writing and deleting files", () => {
  it("writes a new file (its folders made), refuses to write over one without overwrite, and writes over it with", () => {
    const handle = createStorageHandler({ root });
    const created = handle(put({ project: "starter", path: "lib/deep/new.ts", content: "export {};\n" }));
    expect(created.status).toBe(201);
    expect(bodyOf(created)).toEqual({ written: "lib/deep/new.ts", created: true });
    expect(read("starter/lib/deep/new.ts")).toBe("export {};\n");

    const conflict = handle(put({ project: "starter", path: "main.ts", content: "mine" }));
    expect(conflict.status).toBe(409);
    expect(bodyOf(conflict)).toMatchObject({ exists: "main.ts" });
    expect(read("starter/main.ts")).toBe("export const machine = 1;\n");

    const over = handle(put({ project: "starter", path: "main.ts", content: "mine", overwrite: true }));
    expect(over.status).toBe(200);
    expect(bodyOf(over)).toEqual({ written: "main.ts", created: false });
    expect(read("starter/main.ts")).toBe("mine");
  });

  it("says what it refuses, and writes none of it", () => {
    const handle = createStorageHandler({ root });
    const out = handle(put({ project: "starter", path: "../bare/main.ts", content: "x", overwrite: true }));
    expect(out.status).toBe(400);
    expect(bodyOf(out).error).toMatch(/leaves the project's folder/);
    expect(handle(put({ project: "../outside", path: "x.ts", content: "x" })).status).toBe(400);
    expect(handle(put({ project: "starter", path: "x.sh", content: "x" })).status).toBe(400);
    expect(handle(put({ project: "starter", path: "project.json", content: "{}", overwrite: true })).status).toBe(400);
    expect(handle(put({ project: "starter", path: "lib", content: "x", overwrite: true })).status).toBe(400);
    expect(handle(put({ project: "starter", path: "x.ts" })).status).toBe(400);
    expect(handle({ ...put({}), body: "{not json" }).status).toBe(400);
    expect(handle({ ...put({}), body: "[1]" }).status).toBe(400);
    // Not a project, or not there.
    expect(handle(put({ project: "scratch", path: "main.ts", content: "x" })).status).toBe(404);
    expect(handle(put({ project: "nowhere", path: "main.ts", content: "x" })).status).toBe(404);
    expect(handle(request("POST", "/files", {})).status).toBe(404);
    expect(existsSync(join(root, "starter", "x.sh"))).toBe(false);
    expect(existsSync(join(root, "scratch", "main.ts"))).toBe(false);
    expect(existsSync(join(root, "nowhere"))).toBe(false);
  });

  it("refuses a symlink that leads out, one that leads nowhere, and a project folder that is a link", () => {
    const handle = createStorageHandler({ root });
    symlinkSync(join(work, "outside"), join(root, "starter", "escape"));
    expect(bodyOf(handle(put({ project: "starter", path: "escape/x.ts", content: "x" }))).error).toMatch(/through a link/);
    symlinkSync(join(work, "outside", "nothing.ts"), join(root, "starter", "dangling.ts"));
    expect(bodyOf(handle(put({ project: "starter", path: "dangling.ts", content: "x" }))).error).toMatch(/a link to nothing/);
    writeFileSync(join(work, "outside", "real.ts"), "keep");
    symlinkSync(join(work, "outside", "real.ts"), join(root, "starter", "pointer.ts"));
    expect(handle(put({ project: "starter", path: "pointer.ts", content: "x", overwrite: true })).status).toBe(400);
    mkdirSync(join(work, "outside", "proj"));
    writeFileSync(join(work, "outside", "proj", "main.ts"), "keep");
    symlinkSync(join(work, "outside", "proj"), join(root, "linked"));
    expect(bodyOf(handle(put({ project: "linked", path: "main.ts", content: "x", overwrite: true }))).error).toMatch(/a link, or a file/);
    expect(existsSync(join(work, "outside", "x.ts"))).toBe(false);
    expect(existsSync(join(work, "outside", "nothing.ts"))).toBe(false);
    expect(readFileSync(join(work, "outside", "real.ts"), "utf8")).toBe("keep");
    expect(readFileSync(join(work, "outside", "proj", "main.ts"), "utf8")).toBe("keep");
  });

  it("deletes the files asked for — all of them, or none when one is refused — and the folders they leave empty", () => {
    const handle = createStorageHandler({ root });
    const del = (paths: unknown[]) => handle(request("DELETE", "/files", { project: "starter", paths }));
    const refused = del(["lib/util.ts", "lib/missing.ts"]);
    expect(refused.status).toBe(400);
    expect(bodyOf(refused).error).toBe("lib/missing.ts is not in starter.");
    expect(existsSync(join(root, "starter", "lib", "util.ts"))).toBe(true);
    symlinkSync(join(work, "outside"), join(root, "starter", "escape"));
    writeFileSync(join(work, "outside", "keep.ts"), "x");
    expect(del(["escape/keep.ts"]).status).toBe(400);
    expect(del(["notes.txt"]).status).toBe(400);
    expect(del(["lib"]).status).toBe(400);
    expect(del([]).status).toBe(400);
    expect(existsSync(join(work, "outside", "keep.ts"))).toBe(true);

    const deleted = del(["lib/util.ts"]);
    expect(deleted.status).toBe(200);
    expect(bodyOf(deleted)).toEqual({ deleted: ["lib/util.ts"] });
    expect(existsSync(join(root, "starter", "lib"))).toBe(false);
    expect(existsSync(join(root, "starter", "main.ts"))).toBe(true);
  });
});

describe("projects: made, renamed, deleted", () => {
  it("makes a project — its folder, its project.json and its files — and refuses one already there", () => {
    const handle = createStorageHandler({ root });
    const made = handle(request("POST", "/projects", { id: "starter-2", title: "Starter (yours)", files: { "main.ts": "m", "lib/a.ts": "a" } }));
    expect(made.status).toBe(201);
    expect(bodyOf(made)).toEqual({ created: "starter-2", files: ["main.ts", "lib/a.ts"] });
    expect(JSON.parse(read("starter-2/project.json"))).toEqual({ title: "Starter (yours)" });
    expect(read("starter-2/lib/a.ts")).toBe("a");
    expect(listProjects(root).map((project) => project.id)).toContain("starter-2");

    // Anything of that name, a project or not.
    for (const id of ["starter", "scratch"]) {
      const taken = handle(request("POST", "/projects", { id, title: "T", files: { "main.ts": "x" } }));
      expect(taken.status, id).toBe(409);
      expect(bodyOf(taken)).toMatchObject({ exists: id });
    }
    expect(read("starter/main.ts")).toBe("export const machine = 1;\n");
  });

  it("refuses a bad id, title or file before making anything", () => {
    const handle = createStorageHandler({ root });
    const post = (body: unknown) => handle(request("POST", "/projects", body));
    expect(post({ id: "../out", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: ".hidden", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "a//b", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "a/../b", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "a/node_modules/b", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "a/b/", title: "T", files: {} }).status).toBe(400);
    expect(post({ id: Array(9).fill("a").join("/"), title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "x".repeat(65), title: "T", files: {} }).status).toBe(400);
    expect(post({ id: "fine", title: "", files: {} }).status).toBe(400);
    expect(post({ id: "fine", title: "two\nlines", files: {} }).status).toBe(400);
    expect(post({ id: "fine", title: "T", files: { "main.ts": 3 } }).status).toBe(400);
    expect(post({ id: "fine", title: "T", files: ["main.ts"] }).status).toBe(400);
    expect(post({ id: "fine", title: "T", files: { "main.ts": "x", "../escape.ts": "x" } }).status).toBe(400);
    expect(post({ id: "fine", title: "T", files: { "project.json": "{}" } }).status).toBe(400);
    expect(existsSync(join(root, "fine"))).toBe(false);
    expect(existsSync(join(work, "out"))).toBe(false);
    expect(existsSync(join(root, "escape.ts"))).toBe(false);
  });

  it("renames a project in its project.json, its other keys kept — and writes one for a project with none", () => {
    const handle = createStorageHandler({ root });
    expect(bodyOf(handle(request("PATCH", "/projects/starter", { title: "Renamed" })))).toEqual({ renamed: "starter", title: "Renamed" });
    expect(JSON.parse(read("starter/project.json"))).toEqual({ title: "Renamed", group: "basics" });
    expect(handle(request("PATCH", "/projects/bare", { title: "Bare one" })).status).toBe(200);
    expect(JSON.parse(read("bare/project.json"))).toEqual({ title: "Bare one" });
    expect(handle(request("PATCH", "/projects/starter", { title: " " })).status).toBe(400);
    expect(handle(request("PATCH", "/projects/scratch", { title: "X" })).status).toBe(404);
    expect(handle(request("PATCH", "/projects/nowhere", { title: "X" })).status).toBe(404);
  });

  it("still reads a folder described by agentic-state.json, the name before the rename — renamed and deleted there", () => {
    mkdirSync(join(root, "old"));
    writeFileSync(join(root, "old", "agentic-state.json"), '{ "title": "Old one", "group": "basics" }\n');
    writeFileSync(join(root, "old", "machine.ts"), "x");
    const handle = createStorageHandler({ root });
    expect(listProjects(root).find((project) => project.id === "old")).toEqual({ id: "old", title: "Old one", files: ["machine.ts"] });
    expect(pathRefusal("agentic-state.json")).toMatch(/describes the project/);
    expect(handle(request("PATCH", "/projects/old", { title: "Renamed" })).status).toBe(200);
    expect(JSON.parse(read("old/agentic-state.json"))).toEqual({ title: "Renamed", group: "basics" });
    expect(existsSync(join(root, "old", "project.json"))).toBe(false);
    // Both there: project.json is the one read.
    writeFileSync(join(root, "old", "project.json"), '{ "title": "New one" }\n');
    expect(listProjects(root).find((project) => project.id === "old")).toMatchObject({ title: "New one", files: ["machine.ts"] });
    expect(bodyOf(handle(request("DELETE", "/projects/old", {})))).toMatchObject({ folderRemoved: true, left: [] });
  });

  it("deletes a project's files and description — the folder too when nothing else is left, else keeps what is not its", () => {
    const handle = createStorageHandler({ root });
    const kept = handle(request("DELETE", "/projects/starter", {}));
    expect(bodyOf(kept)).toEqual({ deleted: "starter", files: ["lib/util.ts", "main.ts"], folderRemoved: false, left: ["notes.txt"] });
    expect(readFileSync(join(root, "starter", "notes.txt"), "utf8")).toBe("not a project file");
    expect(existsSync(join(root, "starter", "lib"))).toBe(false);
    expect(listProjects(root).map((project) => project.id)).toEqual(["bare"]);

    expect(bodyOf(handle(request("DELETE", "/projects/bare", {})))).toMatchObject({ folderRemoved: true, left: [] });
    expect(existsSync(join(root, "bare"))).toBe(false);
    expect(handle(request("DELETE", "/projects/scratch", {})).status).toBe(404);
    expect(existsSync(join(root, "scratch", "a.ts"))).toBe(true);
  });

  it("never deletes through a linked project folder", () => {
    mkdirSync(join(work, "outside", "proj"));
    writeFileSync(join(work, "outside", "proj", "main.ts"), "keep");
    symlinkSync(join(work, "outside", "proj"), join(root, "linked"));
    expect(createStorageHandler({ root })(request("DELETE", "/projects/linked", {})).status).toBe(400);
    expect(existsSync(join(work, "outside", "proj", "main.ts"))).toBe(true);
  });
});

describe("the watcher's side", () => {
  it("sends a burst of the reader's changes once per project, after it stops — and nothing else", () => {
    vi.useFakeTimers();
    const sent: LocalChange[] = [];
    const notify = changeNotifier({ root, send: (change) => sent.push(change), delayMs: 100 });
    notify("change", join(root, "starter", "main.ts"));
    vi.advanceTimersByTime(50);
    notify("add", join(root, "starter", "lib", "b.ts"));
    notify("unlink", join(root, "bare", "main.ts"));
    notify("change", join(root, "starter", "project.json"));
    // Not a project file, a folder event, outside, hidden, node_modules, the root itself.
    notify("change", join(root, "starter", "notes.txt"));
    notify("addDir", join(root, "starter", "lib"));
    notify("change", join(work, "outside", "x.ts"));
    notify("change", join(root, "starter", ".git", "x.json"));
    notify("change", join(root, "starter", "node_modules", "x.js"));
    notify("change", join(root, "loose.ts"));
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([
      { project: "starter", paths: ["lib/b.ts", "main.ts", "project.json"] },
      { project: "bare", paths: ["main.ts"] },
    ]);
    vi.useRealTimers();
  });

  it("doesn't send back what the handler wrote or deleted itself — unless the disk changed again since", () => {
    let now = 1_000;
    const writes = createWriteLog(() => now);
    const handle = createStorageHandler({ root, writes });
    const main = join(root, "starter", "main.ts");
    handle(put({ project: "starter", path: "main.ts", content: "ours", overwrite: true }));
    expect(writes.isEcho(main)).toBe(true);
    // Someone else wrote it after: theirs.
    writeFileSync(main, "theirs");
    expect(writes.isEcho(main)).toBe(false);
    handle(request("DELETE", "/files", { project: "starter", paths: ["lib/util.ts"] }));
    expect(writes.isEcho(join(root, "starter", "lib", "util.ts"))).toBe(true);
    handle(request("POST", "/projects", { id: "new-one", title: "New", files: { "main.ts": "m" } }));
    expect(writes.isEcho(join(root, "new-one", "main.ts"))).toBe(true);
    expect(writes.isEcho(join(root, "new-one", "project.json"))).toBe(true);
    // Long after, a change is the reader's whatever it holds.
    now += ECHO_MS + 1;
    expect(writes.isEcho(join(root, "new-one", "main.ts"))).toBe(false);
    expect(writes.isEcho(join(root, "bare", "main.ts"))).toBe(false);

    vi.useFakeTimers();
    now = 5_000;
    const sent: LocalChange[] = [];
    const notify = changeNotifier({ root, writes, send: (change) => sent.push(change), delayMs: 10 });
    handle(put({ project: "bare", path: "main.ts", content: "saved by the page", overwrite: true }));
    notify("change", join(root, "bare", "main.ts"));
    vi.advanceTimersByTime(20);
    expect(sent).toEqual([]);
    vi.useRealTimers();
  });
});

describe("folders of projects", () => {
  /** `team/drafts/flow` (a project two folders deep) and `team/solo` beside its folder; `team` itself none. */
  const nest = () => {
    mkdirSync(join(root, "team", "drafts", "flow", "lib"), { recursive: true });
    writeFileSync(join(root, "team", "drafts", "flow", "project.json"), '{ "title": "Flow" }\n');
    writeFileSync(join(root, "team", "drafts", "flow", "main.ts"), "export const machine = 3;\n");
    writeFileSync(join(root, "team", "drafts", "flow", "lib", "a.ts"), "export const a = 1;\n");
    mkdirSync(join(root, "team", "solo"));
    writeFileSync(join(root, "team", "solo", "main.ts"), "export const machine = 4;\n");
  };

  it("lists a project at any depth by its path, never one in a project (its folders are its files')", () => {
    nest();
    // A main.ts in a project's own folder makes no project of it.
    writeFileSync(join(root, "starter", "lib", "main.ts"), "x");
    expect(listProjects(root).map((project) => project.id)).toEqual(["bare", "starter", "team/drafts/flow", "team/solo"]);
    expect(listProjects(root).find((project) => project.id === "team/drafts/flow")).toEqual({ id: "team/drafts/flow", title: "Flow", files: ["lib/a.ts", "main.ts"] });
  });

  it("reads, writes and renames a nested project by its path, %-encoded in the address or not", () => {
    nest();
    const handle = createStorageHandler({ root });
    expect(bodyOf(handle(get("/projects/team%2Fdrafts%2Fflow")))).toMatchObject({ id: "team/drafts/flow", files: { "main.ts": "export const machine = 3;\n" } });
    expect(bodyOf(handle(get("/projects/team/solo")))).toMatchObject({ id: "team/solo" });
    expect(handle(put({ project: "team/drafts/flow", path: "lib/b.ts", content: "b" })).status).toBe(201);
    expect(read("team/drafts/flow/lib/b.ts")).toBe("b");
    expect(handle(request("PATCH", "/projects/team%2Fsolo", { title: "Solo" })).status).toBe(200);
    expect(JSON.parse(read("team/solo/project.json"))).toEqual({ title: "Solo" });
    // A folder that is no project, and a project's own folder, are not projects.
    expect(handle(get("/projects/team")).status).toBe(404);
    expect(handle(get("/projects/starter%2Flib")).status).toBe(400);
  });

  it("makes a project in folders (made on the way), never in a project nor through a link", () => {
    const handle = createStorageHandler({ root });
    const post = (id: string) => handle(request("POST", "/projects", { id, title: "T", files: { "main.ts": "m" } }));
    expect(post("a/b/c").status).toBe(201);
    expect(read("a/b/c/main.ts")).toBe("m");
    expect(listProjects(root).map((project) => project.id)).toContain("a/b/c");
    expect(post("starter/inner").status).toBe(400);
    expect(existsSync(join(root, "starter", "inner"))).toBe(false);
    symlinkSync(join(work, "outside"), join(root, "linked"));
    expect(post("linked/p").status).toBe(400);
    expect(existsSync(join(work, "outside", "p"))).toBe(false);
  });

  it("moves a project's folder to another path, the folders it leaves empty gone — never onto something, into itself or out", () => {
    nest();
    const writes = createWriteLog();
    const handle = createStorageHandler({ root, writes });
    const move = (id: string, to: unknown) => handle(request("POST", "/moves", { id, to }));
    expect(bodyOf(move("team/drafts/flow", "flow"))).toEqual({ moved: "team/drafts/flow", to: "flow" });
    expect(read("flow/lib/a.ts")).toBe("export const a = 1;\n");
    // `drafts` held only it, and went; `team` holds `solo`, and stays.
    expect(existsSync(join(root, "team", "drafts"))).toBe(false);
    expect(existsSync(join(root, "team", "solo"))).toBe(true);
    // Its files' moves are the handler's own: the watcher won't send them back.
    expect(writes.isEcho(join(root, "flow", "main.ts"))).toBe(true);
    expect(writes.isEcho(join(root, "team", "drafts", "flow", "main.ts"))).toBe(true);
    expect(move("flow", "x/y/z").status).toBe(200);
    expect(existsSync(join(root, "x", "y", "z", "main.ts"))).toBe(true);
    expect(move("bare", "starter").status).toBe(409);
    expect(move("bare", "bare/inner").status).toBe(400);
    expect(move("bare", "../out").status).toBe(400);
    expect(move("bare", "starter/lib/bare").status).toBe(400);
    expect(move("team", "elsewhere").status).toBe(404);
    expect(read("bare/main.ts")).toBe("export const machine = 2;\n");
  });

  it("deletes a nested project, and the folders it leaves empty", () => {
    nest();
    const handle = createStorageHandler({ root });
    expect(handle(request("DELETE", "/projects/team%2Fdrafts%2Fflow", {})).status).toBe(200);
    expect(existsSync(join(root, "team", "drafts"))).toBe(false);
    expect(existsSync(join(root, "team", "solo", "main.ts"))).toBe(true);
  });

  it("sends a change as its nearest project's, and one in no project (now) as the folder's", () => {
    nest();
    vi.useFakeTimers();
    const sent: LocalChange[] = [];
    const notify = changeNotifier({ root, send: (change) => sent.push(change), delayMs: 100 });
    notify("change", join(root, "team", "drafts", "flow", "lib", "a.ts"));
    notify("change", join(root, "starter", "lib", "util.ts"));
    // A project gone (its folder moved away): its files are in none now.
    notify("unlink", join(root, "gone", "deep", "main.ts"));
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([
      { project: "team/drafts/flow", paths: ["lib/a.ts"] },
      { project: "starter", paths: ["lib/util.ts"] },
      { project: null, paths: ["gone/deep/main.ts"] },
    ]);
    vi.useRealTimers();
  });
});

describe("the folder, the plugin and the build", () => {
  it("is XSTATE_EDITOR_DIR, absolute or relative to the repo, else local-projects/", () => {
    expect(localFolderOf("/repo", undefined)).toBe("/repo/local-projects");
    expect(localFolderOf("/repo", " ")).toBe("/repo/local-projects");
    expect(localFolderOf("/repo", "machines")).toBe("/repo/machines");
    expect(localFolderOf("/repo", "/home/me/machines")).toBe("/home/me/machines");
  });

  it("mounts nothing unless VITE_XSTATE_EDITOR_LOCAL is 1, and only on the dev server", () => {
    const plugin = localProjectsStorage();
    expect(plugin.apply).toBe("serve");
    const use = vi.fn();
    const server = { config: { env: {}, root: work, mode: "development", envDir: work }, middlewares: { use } };
    (plugin.configureServer as (server: unknown) => void)(server);
    expect(use).not.toHaveBeenCalled();
  });

  it("mounts the handler ahead of Vite's CORS middleware, watches a folder outside the repo, and sends a change as its HMR event", () => {
    vi.useFakeTimers();
    const corsMiddleware = () => {};
    const stack: { route: string; handle: unknown }[] = [
      { route: "", handle: function rejectInvalidRequestMiddleware() {} },
      { route: "", handle: corsMiddleware },
      { route: "", handle: function hostValidationMiddleware() {} },
    ];
    const events: [string, (event: string, file: string) => void][] = [];
    const watcher = { add: vi.fn(), on: vi.fn((name: string, listener: (event: string, file: string) => void) => events.push([name, listener])) };
    const ws = { send: vi.fn() };
    const logger = { info: vi.fn() };
    const server = { middlewares: { stack }, watcher, ws, config: { root: join(work, "repo"), logger } } as unknown as LocalFolderServer;
    const folder = join(work, "made-for-it");
    mountLocalFolder(server, folder);
    expect(existsSync(folder)).toBe(true);
    expect(stack.map((layer) => layer.route)).toEqual(["", "/__xstate-online-editor", "", ""]);
    expect(stack[2].handle).toBe(corsMiddleware);
    expect(watcher.add).toHaveBeenCalledWith(folder);

    mkdirSync(join(folder, "p"));
    writeFileSync(join(folder, "p", "main.ts"), "x");
    events[0][1]("change", join(folder, "p", "main.ts"));
    vi.advanceTimersByTime(1000);
    expect(ws.send).toHaveBeenCalledWith({ type: "custom", event: "xstate-online-editor:local-changed", data: { project: "p", paths: ["main.ts"] } });
    vi.useRealTimers();

    // Inside the repo: watched already.
    const inRepo = { ...server, middlewares: { stack: [] }, watcher: { add: vi.fn(), on: vi.fn() } } as unknown as LocalFolderServer;
    mountLocalFolder(inRepo, join(work, "repo", "local-projects"));
    expect(inRepo.watcher.add).not.toHaveBeenCalled();
    expect(inRepo.middlewares.stack.map((layer) => layer.route)).toEqual(["/__xstate-online-editor"]);
  });

  it("fails a build whose chunks name the handler's prefix or its event", () => {
    const plugin = localFolderStaysOut();
    expect(plugin.apply).toBe("build");
    const error = vi.fn((message: string) => {
      throw new Error(message);
    });
    const generate = (code: string) =>
      (plugin.generateBundle as (this: unknown, options: unknown, bundle: unknown) => void).call({ error }, {}, { "assets/index.js": { type: "chunk", code } });
    expect(() => generate("const ok = 1;")).not.toThrow();
    expect(() => generate('fetch("/__xstate-online-editor/projects")')).toThrow(/assets\/index.js names \/__xstate-online-editor/);
    expect(() => generate('hot.on("xstate-online-editor:local-changed")')).toThrow(/xstate-online-editor:local-changed/);
  });
});

describe("behind node:http, as the dev server runs it", () => {
  const serve = async () => {
    const lines: string[] = [];
    const server = createServer(storageMiddleware({ root, log: (line) => lines.push(line) }));
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    return { base: `http://127.0.0.1:${port}`, origin: `http://127.0.0.1:${port}`, lines, close: () => new Promise((done) => server.close(done)) };
  };

  it("answers its own page, refuses another origin before reading the body, and logs a write", async () => {
    const { base, origin, lines, close } = await serve();
    try {
      expect((await fetch(`${base}/projects`)).status).toBe(200);
      const written = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ project: "starter", path: "fresh.ts", content: "export {};\n" }),
      });
      expect(written.status).toBe(201);
      expect(read("starter/fresh.ts")).toBe("export {};\n");
      expect(lines).toEqual(["PUT /files"]);

      const elsewhere = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: "https://example.com" },
        body: JSON.stringify({ project: "starter", path: "evil.ts", content: "x" }),
      });
      expect(elsewhere.status).toBe(403);
      expect(elsewhere.headers.get("access-control-allow-origin")).toBeNull();
      expect(existsSync(join(root, "starter", "evil.ts"))).toBe(false);
    } finally {
      await close();
    }
  });

  it("refuses a body over the cap with a 413, writing nothing", async () => {
    const { base, origin, close } = await serve();
    try {
      const response = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ project: "starter", path: "big.ts", content: "x".repeat(MAX_BODY_BYTES + 1) }),
      });
      expect(response.status).toBe(413);
      expect(existsSync(join(root, "starter", "big.ts"))).toBe(false);
    } finally {
      await close();
    }
  });
});
