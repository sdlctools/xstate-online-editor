/*
  Runs on jsdom like every test (`src/test/setup.ts` needs a window), but touches only Node: the real file system and a
  real `node:http` server, called with Node's own `fetch`.
*/
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  createStorageHandler,
  listFolders,
  MAX_BODY_BYTES,
  parseGitStatus,
  resolveArticlePath,
  stubIndexOf,
  storageMiddleware,
  type StorageRequest,
} from "../../plugins/mdxEditorStorage.ts";

/*
  The MDX editor's storage (`plugins/mdxEditorStorage.ts`), against a
  temporary articles folder: the path guard that keeps every write under it
  (symlinks included), who it answers — its own origin on loopback only —
  its routes and conflicts; and once behind node:http for real, as the dev
  server's middleware runs it.
*/

let work: string;
let root: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "mdx-editor-storage-"));
  root = join(work, "articles");
  mkdirSync(join(root, "guides"), { recursive: true });
  writeFileSync(join(root, "get-started.mdx"), "---\ntitle: Get started\nsummary: S\n---\n\nBody");
  writeFileSync(join(root, "guides", "index.mdx"), '---\ntitle: "Guides: 2026"\n---\n');
  writeFileSync(join(root, "guides", "printing.mdx"), "---\ntitle: Printing\nsummary: S\n---\n");
  writeFileSync(join(root, "guides", "photo.png"), "png");
  mkdirSync(join(work, "outside"));
});

afterEach(() => rmSync(work, { recursive: true, force: true }));

const refusal = (path: unknown) => {
  try {
    resolveArticlePath(root, path);
  } catch (error) {
    return (error as Error).message;
  }
  return undefined;
};

describe("the path guard", () => {
  it("takes a .mdx or an image under the folder, at any depth, a translation too", () => {
    expect(resolveArticlePath(root, "guides/printing.he.mdx")).toEqual({ absolute: join(root, "guides", "printing.he.mdx"), folders: ["guides"], name: "printing.he.mdx" });
    expect(resolveArticlePath(root, "new/deeper/index.mdx").folders).toEqual(["new", "deeper"]);
    expect(resolveArticlePath(root, "guides/Hall_26.v2.jpg").name).toBe("Hall_26.v2.jpg");
  });

  it("refuses a path that leaves the folder — up, absolute, a backslash, NUL, an empty part", () => {
    expect(refusal("../outside/x.mdx")).toMatch(/leaves the articles folder/);
    expect(refusal("guides/../../x.mdx")).toMatch(/leaves the articles folder/);
    expect(refusal("/etc/x.mdx")).toMatch(/absolute/);
    expect(refusal(join(work, "outside", "x.mdx"))).toMatch(/absolute/);
    expect(refusal("C:/x.mdx")).toMatch(/absolute/);
    expect(refusal("guides\\x.mdx")).toMatch(/use \//);
    expect(refusal("guides/x\0.mdx")).toMatch(/use \//);
    expect(refusal("guides//x.mdx")).toMatch(/empty folder/);
    expect(refusal("")).toBe("No path to write.");
    expect(refusal(3)).toBe("No path to write.");
  });

  it("writes only .mdx and images, under Blog names", () => {
    expect(refusal("guides/x.js")).toMatch(/only .mdx and image/);
    expect(refusal("guides/x.mdx.txt")).toMatch(/only .mdx and image/);
    expect(refusal("guides/x.svg")).toMatch(/only .mdx and image/);
    expect(refusal("guides/x.pgn")).toMatch(/only .mdx and image/);
    expect(refusal("Guides/x.mdx")).toMatch(/the folder "Guides" is not a Blog name/);
    expect(refusal("guides/My Article.mdx")).toMatch(/not an article's name/);
    expect(refusal("guides/x.hebrew.mdx")).toMatch(/not an article's name/);
    expect(refusal("guides/.hidden.png")).toMatch(/not an image's name/);
    expect(refusal("guides/my photo.png")).toMatch(/not an image's name/);
  });

  it("refuses a symlink that leads out, and one that leads nowhere", () => {
    symlinkSync(join(work, "outside"), join(root, "escape"));
    expect(refusal("escape/x.mdx")).toMatch(/through a link/);
    symlinkSync(join(work, "outside", "secret.mdx"), join(root, "dangling.mdx"));
    expect(refusal("dangling.mdx")).toMatch(/a link to nothing/);
    writeFileSync(join(work, "outside", "real.mdx"), "x");
    symlinkSync(join(work, "outside", "real.mdx"), join(root, "pointer.mdx"));
    expect(refusal("pointer.mdx")).toMatch(/through a link/);
  });
});

describe("the folder list", () => {
  it("lists every folder, the root first, with its index's title, its .mdx and image files and each article's facts", () => {
    writeFileSync(join(root, "guides", "notes.txt"), "x");
    writeFileSync(join(root, "guides", "draft.mdx"), "---\ntitle: 'It''s a draft'\ndate: 2026-10-05\ndraft: true\n---\n");
    expect(listFolders(root)).toEqual([
      { path: "", files: ["get-started.mdx"], articles: { "get-started.mdx": { title: "Get started" } }, others: [] },
      {
        path: "guides",
        title: "Guides: 2026",
        files: ["draft.mdx", "index.mdx", "photo.png", "printing.mdx"],
        articles: { "draft.mdx": { title: "It's a draft", date: "2026-10-05", draft: true }, "index.mdx": { title: "Guides: 2026" }, "printing.mdx": { title: "Printing" } },
        // What else is in it — what deleting the folder takes too.
        others: ["notes.txt"],
      },
    ]);
  });
});

const LOCAL = { host: "localhost:5173", origin: "http://localhost:5173" };
const put = (body: unknown, extra: Partial<StorageRequest> = {}): StorageRequest => ({
  method: "PUT",
  url: "/files",
  contentType: "application/json",
  body: JSON.stringify(body),
  ...LOCAL,
  ...extra,
});
const del = (paths: unknown[], folders: unknown[] = [], extra: Partial<StorageRequest> = {}): StorageRequest => ({
  method: "DELETE",
  url: "/files",
  contentType: "application/json",
  body: JSON.stringify({ paths, folders }),
  ...LOCAL,
  ...extra,
});
const read = (path: string) => readFileSync(join(root, ...path.split("/")), "utf8");
const bodyOf = (response: { body?: string }) => JSON.parse(response.body ?? "") as Record<string, unknown>;

describe("who it answers", () => {
  it("answers its own page — a same-origin read with no Origin, a write with its own — and sends no CORS header", () => {
    const handle = createStorageHandler({ root });
    const folders = handle({ method: "GET", url: "/folders", host: LOCAL.host, fetchSite: "same-origin" });
    expect(folders.status).toBe(200);
    expect((bodyOf(folders).folders as unknown[]).length).toBe(2);
    expect(Object.keys(folders.headers).some((name) => name.startsWith("Access-Control"))).toBe(false);
    expect(handle(put({ path: "fresh.mdx", content: "x" })).status).toBe(201);
    expect(handle(put({ path: "other.mdx", content: "x" }, { host: "127.0.0.1:5303", origin: "http://127.0.0.1:5303" })).status).toBe(201);
  });

  it("refuses another site's page — reads, writes and preflights — even on another loopback port", () => {
    const handle = createStorageHandler({ root });
    for (const origin of ["https://example.com", "http://localhost:5174", "http://127.0.0.1:5173", "null"]) {
      expect(handle({ method: "GET", url: "/folders", host: LOCAL.host, origin }).status, origin).toBe(403);
      expect(handle({ method: "OPTIONS", url: "/files", host: LOCAL.host, origin }).status, origin).toBe(403);
      expect(handle(put({ path: "x.mdx", content: "x" }, { origin })).status, origin).toBe(403);
    }
    expect(handle({ method: "GET", url: "/folders", host: LOCAL.host, fetchSite: "cross-site" }).status).toBe(403);
    expect(handle(put({ path: "x.mdx", content: "x" }, { fetchSite: "same-site" })).status).toBe(403);
    expect(existsSync(join(root, "x.mdx"))).toBe(false);
  });

  it("refuses a host that is not loopback (DNS rebinding), a write with no Origin, and a write that is not JSON", () => {
    const handle = createStorageHandler({ root });
    expect(handle({ method: "GET", url: "/folders", host: "attacker.example:5173" }).status).toBe(403);
    expect(handle({ method: "GET", url: "/folders", host: "attacker.example:5173", origin: "http://attacker.example:5173" }).status).toBe(403);
    expect(handle({ method: "GET", url: "/folders" }).status).toBe(403);
    expect(handle(put({ path: "x.mdx", content: "x" }, { origin: undefined })).status).toBe(403);
    expect(handle(put({ path: "x.mdx", content: "x" }, { contentType: "text/plain" })).status).toBe(415);
    expect(handle(del(["get-started.mdx"], [], { contentType: "application/x-www-form-urlencoded" })).status).toBe(415);
    expect(existsSync(join(root, "x.mdx"))).toBe(false);
    expect(existsSync(join(root, "get-started.mdx"))).toBe(true);
  });
});

describe("writing", () => {
  it("writes a new file, refuses to write over one without overwrite, and writes over it with", () => {
    const handle = createStorageHandler({ root });
    const created = handle(put({ path: "guides/new-one.mdx", content: "---\ntitle: N\n---\n" }));
    expect(created.status).toBe(201);
    expect(bodyOf(created)).toEqual({ written: "guides/new-one.mdx", created: true, foldersCreated: [] });
    expect(read("guides/new-one.mdx")).toBe("---\ntitle: N\n---\n");

    const conflict = handle(put({ path: "guides/printing.mdx", content: "mine" }));
    expect(conflict.status).toBe(409);
    expect(bodyOf(conflict)).toMatchObject({ exists: "guides/printing.mdx" });
    expect(read("guides/printing.mdx")).toContain("title: Printing");

    const over = handle(put({ path: "guides/printing.mdx", content: "mine", overwrite: true }));
    expect(over.status).toBe(200);
    expect(bodyOf(over)).toMatchObject({ created: false });
    expect(read("guides/printing.mdx")).toBe("mine");
  });

  it("makes a missing folder with a stub index titled from its name, so the Blog registers it", () => {
    const handle = createStorageHandler({ root });
    const response = handle(put({ path: "guides/club-nights/winter/first.mdx", content: "x" }));
    expect(bodyOf(response)).toMatchObject({ foldersCreated: ["guides/club-nights", "guides/club-nights/winter"] });
    expect(read("guides/club-nights/index.mdx")).toBe('---\ntitle: "Club nights"\n---\n');
    expect(read("guides/club-nights/winter/index.mdx")).toBe(stubIndexOf("winter"));
    // An index already there is left alone.
    expect(read("guides/index.mdx")).toContain("Guides: 2026");
  });

  it("writes an image from base64, byte for byte — and refuses an image sent as text, or an article as base64", () => {
    const handle = createStorageHandler({ root });
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]);
    expect(handle(put({ path: "guides/board.png", content: bytes.toString("base64"), encoding: "base64" })).status).toBe(201);
    expect(readFileSync(join(root, "guides", "board.png"))).toEqual(bytes);
    expect(handle(put({ path: "guides/text.png", content: "<svg/>" })).status).toBe(400);
    expect(handle(put({ path: "guides/b64.mdx", content: "eA==", encoding: "base64" })).status).toBe(400);
    expect(existsSync(join(root, "guides", "text.png"))).toBe(false);
  });

  it("says what it refuses", () => {
    const handle = createStorageHandler({ root });
    const response = handle(put({ path: "../escape.mdx", content: "x" }));
    expect(response.status).toBe(400);
    expect(bodyOf(response).error).toMatch(/leaves the articles folder/);
    symlinkSync(join(work, "outside"), join(root, "escape"));
    expect(handle(put({ path: "escape/x.mdx", content: "x" })).status).toBe(400);
    expect(handle(put({ path: "x.mdx" })).status).toBe(400);
    expect(handle({ ...put({}), body: "{not json" }).status).toBe(400);
    expect(handle({ method: "POST", url: "/files", ...LOCAL }).status).toBe(404);
    expect(existsSync(join(work, "escape.mdx"))).toBe(false);
    expect(existsSync(join(work, "outside", "x.mdx"))).toBe(false);
  });
});

describe("the git status (read only)", () => {
  it("reads git's porcelain: new, changed, deleted and renamed files under the folder, a rename's old path skipped", () => {
    const porcelain = [
      "?? src/views/blog/articles/club/new.mdx",
      " M src/views/blog/articles/get-started.mdx",
      "D  src/views/blog/articles/old.png",
      "R  src/views/blog/articles/moved.mdx",
      "src/views/blog/articles/before.mdx",
      "A  src/views/blog/articles/staged.png",
      " M src/other/file.ts",
      "",
    ].join("\0");
    expect(parseGitStatus(porcelain, "src/views/blog/articles/")).toEqual([
      { path: "club/new.mdx", state: "new" },
      { path: "get-started.mdx", state: "changed" },
      { path: "old.png", state: "deleted" },
      { path: "moved.mdx", state: "renamed" },
      { path: "staged.png", state: "new" },
    ]);
  });

  it("runs git with fixed arguments only, answering the branch and each file with its size — and why not, outside a checkout", () => {
    const calls: (readonly string[])[] = [];
    const git = (args: readonly string[]) => {
      calls.push(args);
      return args[0] === "rev-parse" ? (args[1] === "--show-prefix" ? "src/views/blog/articles/\n" : "feature/x\n") : "?? src/views/blog/articles/guides/photo.png\0";
    };
    const handle = createStorageHandler({ root, git });
    expect(bodyOf(handle({ method: "GET", url: "/git-status?x=;rm%20-rf", ...LOCAL }))).toEqual({
      available: true,
      branch: "feature/x",
      files: [{ path: "guides/photo.png", state: "new", bytes: 3 }],
    });
    expect(calls).toEqual([
      ["rev-parse", "--show-prefix"],
      ["rev-parse", "--abbrev-ref", "HEAD"],
      ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."],
    ]);
    const outside = createStorageHandler({
      root,
      git: () => {
        throw new Error("fatal: not a git repository");
      },
    });
    expect(bodyOf(outside({ method: "GET", url: "/git-status", ...LOCAL }))).toEqual({ available: false, reason: "git could not say: fatal: not a git repository" });
  });
});

describe("deleting, and who imports an image", () => {
  it("deletes the files asked for — all of them, or none when one is refused", () => {
    writeFileSync(join(root, "guides", "printing.he.mdx"), "---\ntitle: P\n---\n");
    const handle = createStorageHandler({ root });
    const refused = handle(del(["guides/printing.he.mdx", "guides/missing.mdx"]));
    expect(refused.status).toBe(400);
    expect(bodyOf(refused).error).toBe("guides/missing.mdx is not there.");
    expect(existsSync(join(root, "guides", "printing.he.mdx"))).toBe(true);

    const deleted = handle(del(["guides/printing.mdx", "guides/printing.he.mdx", "guides/photo.png"]));
    expect(deleted.status).toBe(200);
    expect(bodyOf(deleted)).toEqual({ deleted: ["guides/printing.mdx", "guides/printing.he.mdx", "guides/photo.png"], deletedFolders: [] });
    expect(existsSync(join(root, "guides", "printing.mdx"))).toBe(false);
    // The folder and its index stay.
    expect(existsSync(join(root, "guides", "index.mdx"))).toBe(true);
  });

  it("refuses a path out, a folder as a file, another extension, nothing, and a symlink out", () => {
    writeFileSync(join(root, "guides", "notes.txt"), "x");
    writeFileSync(join(work, "outside", "keep.mdx"), "x");
    symlinkSync(join(work, "outside", "keep.mdx"), join(root, "linked.mdx"));
    const handle = createStorageHandler({ root });
    expect(handle(del(["../outside/keep.mdx"])).status).toBe(400);
    expect(handle(del(["guides"])).status).toBe(400);
    expect(handle(del(["guides/notes.txt"])).status).toBe(400);
    expect(handle(del(["linked.mdx"])).status).toBe(400);
    expect(handle(del([])).status).toBe(400);
    expect(existsSync(join(work, "outside", "keep.mdx"))).toBe(true);
  });

  it("says which articles import an image, read from each article's folder", () => {
    writeFileSync(join(root, "guides", "printing.mdx"), 'import photo from "./photo.png"\n\n## Printing');
    writeFileSync(join(root, "get-started.mdx"), 'import p from "./guides/photo.png"\nimport other from "./other.png"\n');
    mkdirSync(join(root, "guides", "deeper"));
    writeFileSync(join(root, "guides", "deeper", "again.mdx"), "import g from '../photo.png'\n");
    const handle = createStorageHandler({ root });
    const answer = handle({ method: "GET", url: "/importers?path=guides%2Fphoto.png", ...LOCAL });
    expect((bodyOf(answer).importers as string[]).sort()).toEqual(["get-started.mdx", "guides/deeper/again.mdx", "guides/printing.mdx"]);
    expect(handle({ method: "GET", url: "/importers?path=..%2Fx.png", ...LOCAL }).status).toBe(400);
  });

  it("deletes a folder with everything in it, beside files", () => {
    mkdirSync(join(root, "guides", "club"));
    writeFileSync(join(root, "guides", "club", "index.mdx"), "---\ntitle: Club\n---\n");
    writeFileSync(join(root, "guides", "club", "cover.png"), "png");
    writeFileSync(join(root, "guides", "club", "notes.txt"), "notes");
    const handle = createStorageHandler({ root });
    expect(listFolders(root).find((folder) => folder.path === "guides/club")).toMatchObject({ files: ["cover.png", "index.mdx"], others: ["notes.txt"] });
    expect(bodyOf(handle(del(["get-started.mdx"], ["guides/club"])))).toEqual({ deleted: ["get-started.mdx"], deletedFolders: ["guides/club"] });
    expect(existsSync(join(root, "guides", "club"))).toBe(false);
    expect(existsSync(join(root, "guides", "printing.mdx"))).toBe(true);
  });

  it("never deletes the folder itself, nor a folder out, nor one not there, nor a linked one — and then nothing at all", () => {
    const handle = createStorageHandler({ root });
    expect(bodyOf(handle(del([], [""]))).error).toBe("The articles folder itself is never deleted.");
    expect(handle(del([], ["../outside"])).status).toBe(400);
    expect(handle(del([], ["guides/printing.mdx"])).status).toBe(400);
    symlinkSync(join(work, "outside"), join(root, "linked"));
    expect(handle(del([], ["linked"])).status).toBe(400);
    expect(bodyOf(handle(del(["get-started.mdx"], ["nowhere"]))).error).toBe("nowhere/ is not there.");
    expect(existsSync(join(root, "get-started.mdx"))).toBe(true);
    expect(existsSync(join(work, "outside"))).toBe(true);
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
      expect((await fetch(`${base}/folders`)).status).toBe(200);
      const written = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ path: "fresh.mdx", content: "---\ntitle: F\n---\n" }),
      });
      expect(written.status).toBe(201);
      expect(read("fresh.mdx")).toBe("---\ntitle: F\n---\n");
      expect(lines).toEqual(["wrote fresh.mdx"]);

      const elsewhere = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: "https://example.com" },
        body: JSON.stringify({ path: "evil.mdx", content: "x" }),
      });
      expect(elsewhere.status).toBe(403);
      expect(elsewhere.headers.get("access-control-allow-origin")).toBeNull();
      expect(existsSync(join(root, "evil.mdx"))).toBe(false);
    } finally {
      await close();
    }
  });

  it("refuses a body over the cap with a 413, writing nothing", async () => {
    const { base, origin, close } = await serve();
    try {
      const big = "x".repeat(MAX_BODY_BYTES + 1);
      const response = await fetch(`${base}/files`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({ path: "big.mdx", content: big }),
      });
      expect(response.status).toBe(413);
      expect(existsSync(join(root, "big.mdx"))).toBe(false);
    } finally {
      await close();
    }
  });
});
