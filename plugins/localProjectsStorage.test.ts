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
  treeOf,
  type LocalChange,
  type StorageRequest,
} from "./localProjectsStorage.ts";

/*
  The Local folder's storage (`plugins/localProjectsStorage.ts`), against a temporary folder: the path guard that
  keeps every write in its project (symlinks included), who it answers — its own origin on loopback only — the tree
  (folders, projects marked by project.json), its routes and conflicts; the watcher's side, which sends the reader's
  changes and not its own; once behind node:http for real, as the dev server's middleware runs it; and the build's
  check that none of it ships.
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
  // A project whose project.json is no JSON: described by nothing, still a project.
  mkdirSync(join(root, "bare"));
  writeFileSync(join(root, "bare", "project.json"), "not json");
  writeFileSync(join(root, "bare", "main.ts"), "export const machine = 2;\n");
  // Not projects: a main.ts alone; a hidden folder. Folders, then.
  mkdirSync(join(root, "scratch"));
  writeFileSync(join(root, "scratch", "main.ts"), "x");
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
/** `team/drafts/flow` (a project two folders deep, its own `lib/`) and `team/solo` beside its folder. */
const nest = () => {
  mkdirSync(join(root, "team", "drafts", "flow", "lib"), { recursive: true });
  writeFileSync(join(root, "team", "drafts", "flow", "project.json"), '{ "title": "Flow" }\n');
  writeFileSync(join(root, "team", "drafts", "flow", "main.ts"), "export const machine = 3;\n");
  writeFileSync(join(root, "team", "drafts", "flow", "lib", "a.ts"), "export const a = 1;\n");
  mkdirSync(join(root, "team", "solo"));
  writeFileSync(join(root, "team", "solo", "project.json"), '{ "title": "Solo" }\n');
  writeFileSync(join(root, "team", "solo", "main.ts"), "export const machine = 4;\n");
};

describe("the path guard", () => {
  it("takes a project file at any depth, of the types a project holds", () => {
    expect(checkFilePath("main.ts")).toEqual(["main.ts"]);
    expect(checkFilePath("lib/deep/util.mts")).toEqual(["lib", "deep", "util.mts"]);
    for (const name of ["a.ts", "a.tsx", "a.mts", "a.js", "a.mjs", "data.json", "README.md", "_x-y.v2.ts"]) expect(pathRefusal(name), name).toBeUndefined();
  });

  it("refuses a path that leaves the project — up, absolute, a drive, a backslash, NUL, an empty part", () => {
    for (const path of ["../outside/x.ts", "lib/../../x.ts", "./x.ts", "/etc/x.ts", join(work, "outside", "x.ts"), "C:/x.ts", "lib\\x.ts", "lib/x\0.ts", "lib//x.ts"]) {
      expect(pathRefusal(path), path).toMatch(/leaves the project's folder/);
    }
    expect(pathRefusal("")).toBe("No file path.");
    expect(pathRefusal(3)).toBe("No file path.");
  });

  it("refuses other types, hidden parts, node_modules, odd names and the project's own description", () => {
    for (const path of ["x.sh", "x.ts.txt", "x.html", "package.lock", "x"]) expect(pathRefusal(path), path).toMatch(/only .ts, .tsx/);
    expect(pathRefusal(".git/config.json")).toMatch(/not of plain names/);
    expect(pathRefusal(".env.ts")).toMatch(/not of plain names/);
    expect(pathRefusal("node_modules/x/index.js")).toMatch(/never node_modules/);
    expect(pathRefusal("my file.ts")).toMatch(/not of plain names/);
    expect(pathRefusal("project.json")).toMatch(/describes the project/);
    expect(pathRefusal("agentic-state.json")).toMatch(/describes the project/);
    // In a sub-folder it is just a JSON file.
    expect(pathRefusal("lib/project.json")).toBeUndefined();
  });
});

describe("the tree", () => {
  it("is every folder that is no project and every project — a folder with project.json — its description and files", () => {
    nest();
    expect(treeOf(root)).toEqual({
      folders: ["scratch", "team", "team/drafts"],
      projects: [
        { path: "bare", meta: {}, files: ["main.ts"] },
        { path: "starter", meta: { title: "Starter", group: "basics" }, files: ["lib/util.ts", "main.ts"] },
        { path: "team/drafts/flow", meta: { title: "Flow" }, files: ["lib/a.ts", "main.ts"] },
        { path: "team/solo", meta: { title: "Solo" }, files: ["main.ts"] },
      ],
    });
  });

  it("never lists through a link, a hidden file or node_modules, nor a project in a project", () => {
    symlinkSync(join(work, "outside"), join(root, "starter", "linked"));
    writeFileSync(join(work, "outside", "secret.ts"), "x");
    symlinkSync(join(work, "outside", "secret.ts"), join(root, "starter", "pointer.ts"));
    mkdirSync(join(root, "starter", "node_modules", "pkg"), { recursive: true });
    writeFileSync(join(root, "starter", "node_modules", "pkg", "index.js"), "x");
    writeFileSync(join(root, "starter", ".hidden.ts"), "x");
    // A folder that is a link is neither a folder nor a project here.
    mkdirSync(join(work, "outside", "elsewhere"));
    writeFileSync(join(work, "outside", "elsewhere", "project.json"), "{}");
    symlinkSync(join(work, "outside", "elsewhere"), join(root, "elsewhere"));
    // A project.json in a project's own folder makes no project of it.
    writeFileSync(join(root, "starter", "lib", "project.json"), "{}");
    expect(filesOf(join(root, "starter"))).toEqual(["lib/project.json", "lib/util.ts", "main.ts"]);
    expect(listProjects(root).map((project) => project.path)).toEqual(["bare", "starter"]);
    expect(treeOf(root).folders).toEqual(["scratch"]);
  });

  it("still reads a folder described by agentic-state.json, the name before the rename", () => {
    mkdirSync(join(root, "legacy"));
    writeFileSync(join(root, "legacy", "agentic-state.json"), '{ "title": "Old" }');
    writeFileSync(join(root, "legacy", "main.ts"), "m");
    expect(treeOf(root).projects.find((project) => project.path === "legacy")).toEqual({ path: "legacy", meta: { title: "Old" }, files: ["main.ts"] });
  });

  it("answers GET /tree with the folder, and GET /projects/:path with the files' text, %-encoded or not", () => {
    nest();
    const handle = createStorageHandler({ root });
    const tree = handle(get("/tree"));
    expect(tree.status).toBe(200);
    expect(bodyOf(tree)).toMatchObject({ dir: root, folders: ["scratch", "team", "team/drafts"] });
    expect(bodyOf(handle(get("/projects/starter")))).toEqual({
      path: "starter",
      meta: { title: "Starter", group: "basics" },
      files: { "lib/util.ts": "export const x = 1;\n", "main.ts": "export const machine = 1;\n" },
    });
    expect(bodyOf(handle(get("/projects/team%2Fdrafts%2Fflow")))).toMatchObject({ path: "team/drafts/flow", meta: { title: "Flow" } });
    expect(bodyOf(handle(get("/projects/team/solo")))).toMatchObject({ path: "team/solo" });
    // Too large to edit: left out.
    writeFileSync(join(root, "bare", "big.json"), "x".repeat(MAX_FILE_BYTES + 1));
    expect(Object.keys(bodyOf(handle(get("/projects/bare"))).files as object)).toEqual(["main.ts"]);
    // A folder is no project; nor is a project's own folder; nor what isn't there.
    expect(handle(get("/projects/scratch")).status).toBe(404);
    expect(handle(get("/projects/team")).status).toBe(404);
    expect(handle(get("/projects/starter%2Flib")).status).toBe(400);
    expect(handle(get("/projects/nowhere")).status).toBe(404);
    for (const bad of ["..", "%2e%2e", "%zz", "a//b", ".cache"]) expect(handle(get(`/projects/${bad}`)).status, bad).toBe(400);
  });
});

describe("who it answers", () => {
  it("answers its own page — a same-origin read with no Origin, a write with its own — and sends no CORS header", () => {
    const handle = createStorageHandler({ root });
    const tree = handle(get("/tree"));
    expect(tree.status).toBe(200);
    expect(Object.keys(tree.headers).some((name) => name.startsWith("Access-Control"))).toBe(false);
    expect(handle(put({ project: "starter", path: "fresh.ts", content: "x" })).status).toBe(201);
    expect(handle(put({ project: "starter", path: "other.ts", content: "x" }, { host: "localhost:8893", origin: "http://localhost:8893" })).status).toBe(201);
    expect(handle(get("/tree", { host: "[::1]:8892" })).status).toBe(200);
  });

  it("refuses another site's page — reads, writes and preflights — even on another loopback port", () => {
    const handle = createStorageHandler({ root });
    for (const origin of ["https://example.com", "http://127.0.0.1:8893", "http://localhost:8892", "null", "file://"]) {
      expect(handle(get("/tree", { origin })).status, origin).toBe(403);
      expect(handle({ method: "OPTIONS", url: "/files", host: LOCAL.host, origin }).status, origin).toBe(403);
      expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { origin })).status, origin).toBe(403);
    }
    expect(handle(get("/tree", { fetchSite: "cross-site" })).status).toBe(403);
    expect(handle(get("/tree", { fetchSite: "same-site" })).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { fetchSite: "same-site" })).status).toBe(403);
    expect(existsSync(join(root, "starter", "x.ts"))).toBe(false);
  });

  it("refuses a host that is not loopback (DNS rebinding), a write with no Origin, and a write that is not JSON", () => {
    const handle = createStorageHandler({ root });
    expect(handle(get("/tree", { host: "attacker.example:8892" })).status).toBe(403);
    expect(handle(get("/tree", { host: "attacker.example:8892", origin: "http://attacker.example:8892" })).status).toBe(403);
    expect(handle({ method: "GET", url: "/tree" }).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { origin: undefined })).status).toBe(403);
    expect(handle(put({ project: "starter", path: "x.ts", content: "x" }, { contentType: "text/plain" })).status).toBe(415);
    expect(handle(request("DELETE", "/files", { project: "starter", paths: ["main.ts"] }, { contentType: "application/x-www-form-urlencoded" })).status).toBe(415);
    expect(handle(request("POST", "/projects", { path: "x", meta: {}, files: {} }, { contentType: "multipart/form-data" })).status).toBe(415);
    expect(handle(request("DELETE", "/entries", { path: "starter" }, { contentType: "text/plain" })).status).toBe(415);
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

  it("writes a nested project's files by its path", () => {
    nest();
    const handle = createStorageHandler({ root });
    expect(handle(put({ project: "team/drafts/flow", path: "lib/b.ts", content: "b" })).status).toBe(201);
    expect(read("team/drafts/flow/lib/b.ts")).toBe("b");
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
    // Not a project (a main.ts alone makes none), or not there.
    expect(handle(put({ project: "scratch", path: "main.ts", content: "x", overwrite: true })).status).toBe(404);
    expect(handle(put({ project: "nowhere", path: "main.ts", content: "x" })).status).toBe(404);
    expect(handle(request("POST", "/files", {})).status).toBe(404);
    expect(existsSync(join(root, "starter", "x.sh"))).toBe(false);
    expect(read("scratch/main.ts")).toBe("x");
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
    writeFileSync(join(work, "outside", "proj", "project.json"), "{}");
    writeFileSync(join(work, "outside", "proj", "main.ts"), "keep");
    symlinkSync(join(work, "outside", "proj"), join(root, "linked"));
    expect(bodyOf(handle(put({ project: "linked", path: "main.ts", content: "x", overwrite: true }))).error).toMatch(/a link, or a file/);
    expect(existsSync(join(work, "outside", "x.ts"))).toBe(false);
    expect(existsSync(join(work, "outside", "nothing.ts"))).toBe(false);
    expect(readFileSync(join(work, "outside", "real.ts"), "utf8")).toBe("keep");
    expect(readFileSync(join(work, "outside", "proj", "main.ts"), "utf8")).toBe("keep");
  });

  it("deletes the files asked for — all of them, or none when one is refused — keeping the folders they leave empty", () => {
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
    // The folder stays, as a file system's does: the project's empty folder now.
    expect(existsSync(join(root, "starter", "lib"))).toBe(true);
    expect(existsSync(join(root, "starter", "main.ts"))).toBe(true);
    expect(bodyOf(handle(get("/projects/starter"))).folders).toEqual(["lib"]);
  });
});

describe("a project's own folders", () => {
  it("are listed when empty — the deepest of each line — in the tree and in the project", () => {
    mkdirSync(join(root, "starter", "docs", "drafts"), { recursive: true });
    mkdirSync(join(root, "starter", "lib", "old"));
    mkdirSync(join(root, "starter", "tests"));
    // Not the project's: a hidden folder, node_modules; a folder holding a file of another type is empty to it.
    mkdirSync(join(root, "starter", ".git"));
    mkdirSync(join(root, "starter", "node_modules"));
    mkdirSync(join(root, "starter", "assets"));
    writeFileSync(join(root, "starter", "assets", "logo.png"), "x");
    const handle = createStorageHandler({ root });
    expect(treeOf(root).projects.find((project) => project.path === "starter")?.folders).toEqual(["assets", "docs/drafts", "lib/old", "tests"]);
    expect(bodyOf(handle(get("/projects/starter"))).folders).toEqual(["assets", "docs/drafts", "lib/old", "tests"]);
    // None: no `folders` at all.
    expect(treeOf(root).projects.find((project) => project.path === "bare")).not.toHaveProperty("folders");
  });

  it("are made with a new project", () => {
    const handle = createStorageHandler({ root });
    const made = handle(request("POST", "/projects", { path: "fresh", meta: { title: "Fresh" }, files: { "main.ts": "x" }, folders: ["lib/guards", "docs"] }));
    expect(made.status).toBe(201);
    expect(existsSync(join(root, "fresh", "lib", "guards"))).toBe(true);
    expect(bodyOf(handle(get("/projects/fresh"))).folders).toEqual(["docs", "lib/guards"]);
    expect(handle(request("POST", "/projects", { path: "bad", meta: {}, files: {}, folders: ["../out"] })).status).toBe(400);
    expect(handle(request("POST", "/projects", { path: "bad", meta: {}, files: {}, folders: "lib" })).status).toBe(400);
    expect(existsSync(join(root, "bad"))).toBe(false);
  });

  it("are kept as PUT /project-folders says: the listed made, an empty one not listed removed, anything else left", () => {
    mkdirSync(join(root, "starter", "stale", "deeper"), { recursive: true });
    mkdirSync(join(root, "starter", "assets"));
    writeFileSync(join(root, "starter", "assets", "logo.png"), "x");
    const handle = createStorageHandler({ root });
    const kept = handle(request("PUT", "/project-folders", { project: "starter", folders: ["docs/drafts", "lib/new"] }));
    expect(kept.status).toBe(200);
    expect(bodyOf(kept)).toEqual({ made: ["docs/drafts", "lib/new"], removed: ["stale", "stale/deeper"] });
    expect(existsSync(join(root, "starter", "docs", "drafts"))).toBe(true);
    expect(existsSync(join(root, "starter", "stale"))).toBe(false);
    // A folder holding something that is not the project's stays; one holding its files is the files'.
    expect(existsSync(join(root, "starter", "assets", "logo.png"))).toBe(true);
    expect(existsSync(join(root, "starter", "lib", "util.ts"))).toBe(true);
    expect(bodyOf(handle(get("/projects/starter"))).folders).toEqual(["assets", "docs/drafts", "lib/new"]);
    // None listed: the empty ones go.
    expect(bodyOf(handle(request("PUT", "/project-folders", { project: "starter", folders: [] }))).removed).toEqual(["docs", "docs/drafts", "lib/new"]);
  });

  it("refuses a folder that leaves the project, goes through a link or a file, or is no plain name — making none of them", () => {
    const handle = createStorageHandler({ root });
    const keep = (folders: unknown) => handle(request("PUT", "/project-folders", { project: "starter", folders }));
    for (const folders of [["../out"], ["/abs"], [".git"], ["node_modules"], ["a//b"], ["main.ts/x"], "lib", [1]]) expect(keep(folders).status, JSON.stringify(folders)).toBe(400);
    symlinkSync(join(work, "outside"), join(root, "starter", "escape"));
    expect(keep(["ok", "escape/in"]).status).toBe(400);
    expect(existsSync(join(root, "starter", "ok"))).toBe(false);
    expect(existsSync(join(work, "outside", "in"))).toBe(false);
    expect(handle(request("PUT", "/project-folders", { project: "scratch", folders: ["x"] })).status).toBe(404);
  });

  it("send a change of the reader's to the project, never the handler's own", () => {
    vi.useFakeTimers();
    const writes = createWriteLog();
    const sent: LocalChange[] = [];
    const notify = changeNotifier({ root, writes, send: (change) => sent.push(change), delayMs: 100 });
    const handle = createStorageHandler({ root, writes });
    handle(request("PUT", "/project-folders", { project: "starter", folders: ["mine"] }));
    notify("addDir", join(root, "starter", "mine"));
    mkdirSync(join(root, "starter", "theirs"));
    notify("addDir", join(root, "starter", "theirs"));
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([{ project: "starter", paths: ["theirs"] }]);
    vi.useRealTimers();
  });
});

describe("projects and folders: made, described, moved, deleted", () => {
  it("makes a project — its folder and the folders on the way, its project.json, its files — and refuses one where anything is", () => {
    const handle = createStorageHandler({ root });
    const post = (path: string, files: Record<string, string> = { "main.ts": "m", "lib/a.ts": "a" }) =>
      handle(request("POST", "/projects", { path, meta: { title: "Starter (yours)", origin: "examples/basics/starter" }, files }));
    const made = post("team/starter-2");
    expect(made.status).toBe(201);
    expect(bodyOf(made)).toEqual({ created: "team/starter-2" });
    expect(read("team/starter-2/project.json")).toBe('{\n  "title": "Starter (yours)",\n  "origin": "examples/basics/starter"\n}\n');
    expect(read("team/starter-2/lib/a.ts")).toBe("a");
    expect(treeOf(root).projects.map((project) => project.path)).toContain("team/starter-2");
    // Anything of that name, a project or a folder.
    for (const path of ["starter", "scratch", "team"]) {
      const taken = post(path, { "main.ts": "x" });
      expect(taken.status, path).toBe(409);
      expect(bodyOf(taken)).toMatchObject({ exists: path });
    }
    expect(read("starter/main.ts")).toBe("export const machine = 1;\n");
  });

  it("refuses a bad path, description or file before making anything — never in a project nor through a link", () => {
    const handle = createStorageHandler({ root });
    const post = (body: Record<string, unknown>) => handle(request("POST", "/projects", { path: "fine", meta: { title: "T" }, files: {}, ...body }));
    for (const path of ["../out", ".hidden", "a//b", "a/../b", "a/node_modules/b", "a/b/", "x".repeat(65), Array(9).fill("a").join("/"), 3]) expect(post({ path }).status, String(path)).toBe(400);
    expect(post({ meta: "T" }).status).toBe(400);
    expect(post({ meta: ["T"] }).status).toBe(400);
    expect(post({ files: { "main.ts": 3 } }).status).toBe(400);
    expect(post({ files: ["main.ts"] }).status).toBe(400);
    expect(post({ files: { "main.ts": "x", "../escape.ts": "x" } }).status).toBe(400);
    expect(post({ files: { "project.json": "{}" } }).status).toBe(400);
    expect(post({ path: "starter/inner" }).status).toBe(400);
    symlinkSync(join(work, "outside"), join(root, "linked"));
    expect(post({ path: "linked/p" }).status).toBe(400);
    expect(existsSync(join(root, "fine"))).toBe(false);
    expect(existsSync(join(root, "starter", "inner"))).toBe(false);
    expect(existsSync(join(work, "outside", "p"))).toBe(false);
    expect(existsSync(join(work, "out"))).toBe(false);
  });

  it("writes a project's description as sent, into the file it has (the old name included)", () => {
    const handle = createStorageHandler({ root });
    expect(handle(request("PUT", "/meta", { path: "starter", meta: { title: "Renamed", group: "basics", extra: [1] } })).status).toBe(200);
    expect(JSON.parse(read("starter/project.json"))).toEqual({ title: "Renamed", group: "basics", extra: [1] });
    mkdirSync(join(root, "legacy"));
    writeFileSync(join(root, "legacy", "agentic-state.json"), '{ "title": "Old" }');
    expect(handle(request("PUT", "/meta", { path: "legacy", meta: { title: "New" } })).status).toBe(200);
    expect(JSON.parse(read("legacy/agentic-state.json"))).toEqual({ title: "New" });
    expect(existsSync(join(root, "legacy", "project.json"))).toBe(false);
    expect(handle(request("PUT", "/meta", { path: "scratch", meta: { title: "X" } })).status).toBe(404);
    expect(handle(request("PUT", "/meta", { path: "starter", meta: "X" })).status).toBe(400);
  });

  it("makes a folder (and the folders on the way), never where anything is nor in a project", () => {
    const handle = createStorageHandler({ root });
    const folder = (path: unknown) => handle(request("POST", "/folders", { path }));
    expect(folder("team/drafts").status).toBe(201);
    expect(treeOf(root).folders).toEqual(["scratch", "team", "team/drafts"]);
    expect(folder("team").status).toBe(409);
    expect(folder("starter").status).toBe(409);
    expect(folder("starter/inner").status).toBe(400);
    expect(folder("a b").status).toBe(400);
  });

  it("moves a project or a folder with what it holds — never onto something, into itself, into a project, nor too deep", () => {
    nest();
    const writes = createWriteLog();
    const handle = createStorageHandler({ root, writes });
    const move = (from: unknown, to: unknown) => handle(request("POST", "/moves", { from, to }));
    expect(bodyOf(move("team/drafts/flow", "flow"))).toEqual({ moved: "team/drafts/flow", to: "flow" });
    expect(read("flow/lib/a.ts")).toBe("export const a = 1;\n");
    // The folders it leaves stay, empty or not: a folder is the reader's until deleted.
    expect(existsSync(join(root, "team", "drafts"))).toBe(true);
    // Its files' moves are the handler's own: the watcher won't send them back.
    expect(writes.isEcho(join(root, "flow", "main.ts"))).toBe(true);
    expect(writes.isEcho(join(root, "team", "drafts", "flow", "main.ts"))).toBe(true);
    // A folder, with the projects in it.
    expect(move("team", "archive/2025/team").status).toBe(200);
    expect(read("archive/2025/team/solo/main.ts")).toBe("export const machine = 4;\n");
    expect(treeOf(root).projects.map((project) => project.path)).toEqual(["archive/2025/team/solo", "bare", "flow", "starter"]);
    expect(move("bare", "starter").status).toBe(409);
    expect(move("archive", "archive/inner").status).toBe(400);
    expect(move("bare", "starter/lib/bare").status).toBe(400);
    expect(move("bare", "../out").status).toBe(400);
    expect(move("archive", Array(7).fill("x").join("/")).status).toBe(400);
    expect(move("nowhere", "elsewhere").status).toBe(404);
    expect(read("bare/main.ts")).toBe("export const machine = 2;\n");
  });

  it("deletes a project's files and description — its folder too when nothing else is left, else keeps what is not its", () => {
    const handle = createStorageHandler({ root });
    const del = (path: unknown) => handle(request("DELETE", "/entries", { path }));
    const kept = del("starter");
    expect(bodyOf(kept)).toEqual({ deleted: "starter", files: ["lib/util.ts", "main.ts"], left: ["notes.txt"] });
    expect(read("starter/notes.txt")).toBe("not a project file");
    expect(existsSync(join(root, "starter", "project.json"))).toBe(false);
    expect(bodyOf(del("bare"))).toMatchObject({ left: [] });
    expect(existsSync(join(root, "bare"))).toBe(false);
    expect(del("nowhere").status).toBe(404);
  });

  it("deletes a folder: each project in it, then its folders left empty — anything else stays", () => {
    nest();
    writeFileSync(join(root, "team", "drafts", "README.txt"), "mine");
    const handle = createStorageHandler({ root });
    const deleted = handle(request("DELETE", "/entries", { path: "team" }));
    expect(bodyOf(deleted)).toEqual({
      deleted: "team",
      files: ["team/drafts/flow/lib/a.ts", "team/drafts/flow/main.ts", "team/solo/main.ts"],
      left: ["drafts"],
    });
    expect(read("team/drafts/README.txt")).toBe("mine");
    expect(existsSync(join(root, "team", "solo"))).toBe(false);
    expect(handle(request("DELETE", "/entries", { path: "scratch" })).status).toBe(200);
    // A main.ts alone is the reader's, not the studio's: it stays.
    expect(read("scratch/main.ts")).toBe("x");
  });

  it("never deletes through a linked folder", () => {
    mkdirSync(join(work, "outside", "proj"));
    writeFileSync(join(work, "outside", "proj", "project.json"), "{}");
    writeFileSync(join(work, "outside", "proj", "main.ts"), "keep");
    symlinkSync(join(work, "outside", "proj"), join(root, "linked"));
    const handle = createStorageHandler({ root });
    expect(handle(request("DELETE", "/entries", { path: "linked" })).status).toBe(400);
    expect(readFileSync(join(work, "outside", "proj", "main.ts"), "utf8")).toBe("keep");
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
    // A project's own folder made: its project's change too.
    notify("addDir", join(root, "starter", "lib"));
    // Not a project file, outside, hidden, node_modules, the folder's own file.
    notify("change", join(root, "starter", "notes.txt"));
    notify("change", join(work, "outside", "x.ts"));
    notify("change", join(root, "starter", ".git", "x.json"));
    notify("change", join(root, "starter", "node_modules", "x.js"));
    notify("change", join(root, "loose.ts"));
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([
      { project: "starter", paths: ["lib", "lib/b.ts", "main.ts", "project.json"] },
      { project: "bare", paths: ["main.ts"] },
    ]);
    vi.useRealTimers();
  });

  it("sends a change as its nearest project's, and one in no project — or a folder of the tree's — as the tree's", () => {
    nest();
    vi.useFakeTimers();
    const sent: LocalChange[] = [];
    const notify = changeNotifier({ root, send: (change) => sent.push(change), delayMs: 100 });
    notify("change", join(root, "team", "drafts", "flow", "lib", "a.ts"));
    // A project gone (its folder moved away): its files are in none now. A main.ts alone is in none either.
    notify("unlink", join(root, "gone", "deep", "main.ts"));
    notify("change", join(root, "scratch", "main.ts"));
    notify("addDir", join(root, "team", "new"));
    notify("unlinkDir", join(root, "old"));
    vi.advanceTimersByTime(100);
    expect(sent).toEqual([
      { project: "team/drafts/flow", paths: ["lib/a.ts"] },
      { project: null, paths: ["gone/deep/main.ts", "old", "scratch/main.ts", "team/new"] },
    ]);
    vi.useRealTimers();
  });

  it("doesn't send back what the handler wrote, moved or deleted itself — unless the disk changed again since", () => {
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
    handle(request("POST", "/projects", { path: "new-one", meta: { title: "New" }, files: { "main.ts": "m" } }));
    expect(writes.isEcho(join(root, "new-one", "main.ts"))).toBe(true);
    expect(writes.isEcho(join(root, "new-one", "project.json"))).toBe(true);
    handle(request("PUT", "/meta", { path: "new-one", meta: { title: "Newer" } }));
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
    writeFileSync(join(folder, "p", "project.json"), "{}");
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
    expect(() => generate('fetch("/__xstate-online-editor/tree")')).toThrow(/assets\/index.js names \/__xstate-online-editor/);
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
      expect((await fetch(`${base}/tree`)).status).toBe(200);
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
