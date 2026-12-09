/**
 * **The MDX editor's storage, inside Vite's dev server** (`.claude/rules/mdx-editor.md`) —
 * what the editor (`/dev/mdx-editor`, `src/mdxEditor/`) saves through. A
 * Vite plugin (`apply: "serve"`) that mounts a small JSON handler under
 * `/__mdx-editor/` — and only when `VITE_MDX_EDITOR=1` (`yarn mdx-editor`,
 * which is `vite --mode mdx-editor` reading `.env.mdx-editor`). Plain
 * `yarn dev`, Vitest and `vite build` never mount it. It writes an article's
 * `.mdx`, or an image it shows, straight into the articles folder, where the
 * Blog's plugin (`blogArticles.ts`) picks the change up.
 *
 *   GET    /folders     → { folders: [{ path, title?, files, articles, others }] } — every
 *                         folder under the articles folder (the root is ""), its index's title,
 *                         its `.mdx` and image files, each `.mdx`'s title, date and draft
 *   GET    /git-status  → { available: true, branch, files: [{ path, state, bytes? }] } — what
 *                         git has not got of the folder; or { available: false, reason }. Read
 *                         only: `git` with fixed arguments, nothing from the request in them
 *   GET    /importers?path=<an image> → { importers: [<.mdx>…] } — the articles importing it
 *   PUT    /files       { path, content, encoding?, overwrite? } → 201/200 { written, created, foldersCreated }
 *                         (`encoding: "base64"` for an image); 409 { error, exists } when the
 *                         file is there and `overwrite` is not set
 *   DELETE /files       { paths, folders? } → { deleted, deletedFolders } — all checked before any goes
 *
 * **What it refuses** (400): a path that is not relative, that leaves the
 * folder (`..`, absolute, a backslash, NUL, a symlink pointing out, a link to
 * nothing), a file that is not `.mdx` or an image (`.png`, `.jpg`, `.jpeg`,
 * `.webp`, `.gif`), a folder or `.mdx` name that is not a Blog name
 * (lower-case words and dashes); a body over `MAX_BODY_BYTES` (413). A
 * folder a write names that is not there yet is made with a stub
 * `index.mdx`, so the Blog registers it.
 *
 * **Who it answers** (403 otherwise) — the dev server listens on loopback,
 * but any page the developer has open on any site can make the browser send
 * a request to `localhost:5173`:
 *
 * - the `Host` must be a loopback name (`localhost`, `127.0.0.1`, `[::1]`),
 *   so a DNS-rebinding page whose name now points at 127.0.0.1 is refused;
 * - an `Origin`, when sent, must be **this server's own** (`http(s)://<Host>`),
 *   and a `Sec-Fetch-Site`, when sent, `same-origin`: a page elsewhere is
 *   refused, reads included. A write (PUT, DELETE) must carry its `Origin`
 *   (every browser sends one on these methods) and be
 *   `Content-Type: application/json` — which no HTML form can send and which,
 *   cross-site, needs a CORS preflight this handler never grants (it sends no
 *   `Access-Control-*` header at all).
 *
 * The chess app's separate service (port 5172) needed CORS headers and a
 * `MDX_EDITOR_ORIGINS` list to be called from Vite's port; served from the
 * same origin as the editor, neither is needed, and both are gone.
 *
 * Node alone (`node:fs`, `node:http` types) — type-checked by
 * `tsconfig.node.json`; `src/mdxEditor/storageHandler.test.ts` tests it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import type { Plugin } from "vite";

/** Where the handler is mounted on the dev server. The editor's `storageClient.ts` calls the same. */
export const MDX_EDITOR_PREFIX = "/__mdx-editor";
/** The largest body a write takes — an image, as base64. */
export const MAX_BODY_BYTES = 20 * 1024 * 1024;

/** A Blog path segment — a folder's name, an article's slug. */
const SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
/** An article file's name: a slug or `index`, a language's two letters optional, `.mdx`. */
const MDX_NAME = /^[a-z0-9][a-z0-9-]*(?:\.[a-z]{2})?\.mdx$/;
/** An image an article shows: a PNG, a JPEG, a WebP or a GIF. */
const IMAGE = /\.(?:png|jpe?g|webp|gif)$/i;
const IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|webp|gif)$/i;
/** The files the handler lists, writes and deletes: an article, an image. */
const ARTICLE_FILE = /\.(?:mdx|png|jpe?g|webp|gif)$/i;

export type StorageRequest = {
  method: string;
  /** The request's path and query under the prefix — `/folders`. */
  url: string;
  /** The `Origin` header — absent from a same-origin GET and from a request no browser made. */
  origin?: string;
  /** The `Host` header. */
  host?: string;
  /** The `Sec-Fetch-Site` header a browser sends — `same-origin`, `same-site`, `cross-site`, `none`. */
  fetchSite?: string;
  /** The `Content-Type` header. */
  contentType?: string;
  body?: string;
};

export type StorageResponse = { status: number; headers: Record<string, string>; body?: string };

export type StorageOptions = {
  /** The articles folder — the only place anything is written. */
  root: string;
  /** Runs `git` with these arguments in `root`, its output as text — the tests' stand-in. Absent, the real `git`. */
  git?: (args: readonly string[]) => string;
};

/** An article file's frontmatter, as much as a list needs: its title, its date, whether it is a draft. */
type ArticleFacts = { title?: string; date?: string; draft?: boolean };

/** A folder under the articles folder, as `GET /folders` lists it. */
export type StorageFolder = {
  path: string;
  title?: string;
  files: string[];
  /** Each `.mdx` file's facts, by its name. */
  articles: Record<string, ArticleFacts>;
  /** Its other files, which go with it when the folder is deleted. */
  others: string[];
};

export class Refused extends Error {}

/** A loopback host, with or without a port: `localhost`, `127.0.0.1`, `[::1]`. */
const LOOPBACK = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/** `new-folder` → "New folder" — a stub index's title. */
const titleFromName = (name: string): string => {
  const words = name.replace(/-+/g, " ").trim();
  return words === "" ? name : `${words[0].toUpperCase()}${words.slice(1)}`;
};

/** The stub `index.mdx` a folder made for a write gets, so the Blog names it. */
export const stubIndexOf = (name: string): string => `---\ntitle: ${JSON.stringify(titleFromName(name))}\n---\n`;

/** Whether `child` is `parent` or inside it. */
const inside = (parent: string, child: string): boolean => {
  const path = relative(parent, child);
  return path === "" || (!path.startsWith("..") && !isAbsolute(path));
};

/**
 * **The path guard**: `path` (relative to `root`, `/`-separated) checked and
 * resolved to the file it names — or a `Refused` saying why not. Lexically
 * it must stay under `root`, name a `.mdx` or an image and use Blog names for
 * its folders; on disk, the nearest part of it that exists must, with its
 * symlinks followed, still be under `root`.
 */
export const resolveArticlePath = (root: string, path: unknown): { absolute: string; folders: string[]; name: string } => {
  if (typeof path !== "string" || path.trim() === "") throw new Refused("No path to write.");
  if (path.includes("\0") || path.includes("\\")) throw new Refused(`${path}: not a path under the articles folder — use / between folders.`);
  if (path.startsWith("/") || isAbsolute(path) || /^[A-Za-z]:/.test(path)) throw new Refused(`${path}: an absolute path — give it relative to the articles folder.`);
  const parts = path.split("/");
  if (parts.some((part) => part === ".." || part === "." || part === "")) throw new Refused(`${path}: leaves the articles folder or has an empty folder — give it as folder/name.`);
  const name = parts.at(-1) ?? "";
  const folders = parts.slice(0, -1);
  if (!ARTICLE_FILE.test(name)) throw new Refused(`${path}: only .mdx and image (.png, .jpg, .webp, .gif) files are written.`);
  const bad = folders.find((folder) => !SEGMENT.test(folder));
  if (bad !== undefined) throw new Refused(`${path}: the folder "${bad}" is not a Blog name — lower-case words and dashes.`);
  if (name.endsWith(".mdx") && !MDX_NAME.test(name)) throw new Refused(`${path}: "${name}" is not an article's name — lower-case words and dashes, then .mdx (.he.mdx for a translation).`);
  if (IMAGE.test(name) && !IMAGE_NAME.test(name)) throw new Refused(`${path}: "${name}" is not an image's name — letters, digits, dots, dashes and underscores.`);

  const base = resolve(root);
  const absolute = resolve(base, ...parts);
  if (!inside(base, absolute)) throw new Refused(`${path}: leaves the articles folder.`);

  // Follow what is already on disk: a symlink anywhere along the way may not lead out.
  const realBase = realpathSync(base);
  const link = lstatSync(absolute, { throwIfNoEntry: false });
  // A link to nowhere: writing through it would make its target, wherever that is.
  if (link?.isSymbolicLink() === true && !existsSync(absolute)) throw new Refused(`${path}: is a link to nothing.`);
  let existing = absolute;
  while (!existsSync(existing) && existing !== base) existing = dirname(existing);
  if (!inside(realBase, realpathSync(existing))) throw new Refused(`${path}: leads out of the articles folder through a link.`);
  if (existsSync(absolute) && !statSync(absolute).isFile()) throw new Refused(`${path}: is a folder, not a file.`);
  return { absolute, folders, name };
};

/**
 * **The folder guard**: `path` (relative to `root`) checked and resolved
 * to a folder under it that may be deleted — Blog names all the way down,
 * never `root` itself, there, a folder and no link, and, its links
 * followed, still under `root`.
 */
export const resolveArticleFolder = (root: string, path: unknown): string => {
  if (typeof path !== "string" || path.trim() === "") throw new Refused("The articles folder itself is never deleted.");
  const parts = path.split("/");
  const bad = parts.find((part) => !SEGMENT.test(part));
  if (bad !== undefined) throw new Refused(`${path}: "${bad}" is not a Blog folder's name.`);
  const base = resolve(root);
  const absolute = resolve(base, ...parts);
  if (!inside(base, absolute) || absolute === base) throw new Refused(`${path}: leaves the articles folder.`);
  const found = lstatSync(absolute, { throwIfNoEntry: false });
  if (found === undefined) throw new Refused(`${path}/ is not there.`);
  if (found.isSymbolicLink() || !found.isDirectory()) throw new Refused(`${path}: is not a folder.`);
  if (!inside(realpathSync(base), realpathSync(absolute))) throw new Refused(`${path}: leads out of the articles folder.`);
  return absolute;
};

/** A file of the articles folder that git has not got as it is. */
export type GitFileState = "new" | "changed" | "deleted" | "renamed";
type GitFile = { path: string; state: GitFileState; bytes?: number };

/**
 * `git status --porcelain=v1 -z` read: each entry's state and its path
 * under the articles folder — `prefix` (`git rev-parse --show-prefix`, the
 * folder's path in the checkout) taken off. A rename's old path, which
 * follows it, is skipped; an entry outside the folder is left out.
 */
export const parseGitStatus = (porcelain: string, prefix: string): { path: string; state: GitFileState }[] => {
  const entries = porcelain.split("\0");
  const files: { path: string; state: GitFileState }[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry.length < 4) continue;
    const code = entry.slice(0, 2);
    const path = entry.slice(3);
    // A rename or a copy names its old path in the next entry.
    if (code.includes("R") || code.includes("C")) index += 1;
    if (!path.startsWith(prefix)) continue;
    const state: GitFileState = code === "??" || code.includes("A") ? "new" : code.includes("D") ? "deleted" : code.includes("R") ? "renamed" : "changed";
    files.push({ path: path.slice(prefix.length), state });
  }
  return files;
};

/** The real `git`, in `cwd` — fixed arguments only, no shell. */
const runGit =
  (cwd: string) =>
  (args: readonly string[]): string =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 * 1024 * 1024 });

/** What git has not got of the articles folder — or why it cannot say. */
const gitStatusOf = (root: string, git: (args: readonly string[]) => string = runGit(root)) => {
  try {
    const prefix = git(["rev-parse", "--show-prefix"]).trim();
    const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).trim();
    const files: GitFile[] = parseGitStatus(git(["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."]), prefix).map((file) => {
      const absolute = join(root, ...file.path.split("/"));
      return existsSync(absolute) ? { ...file, bytes: statSync(absolute).size } : file;
    });
    return { available: true as const, branch, files };
  } catch (error) {
    return { available: false as const, reason: `git could not say: ${(error as Error).message.split("\n")[0]}` };
  }
};

/** A frontmatter line's value — a plain, a double- or a single-quoted YAML scalar. */
const scalarOf = (value: string): string | undefined => {
  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value) as string;
    } catch {
      return value.slice(1, -1);
    }
  }
  return /^'.*'$/.test(value) ? value.slice(1, -1).replace(/''/g, "'") : value || undefined;
};

/** A `.mdx` file's title, date and draft from its frontmatter — read line by line, enough for a list. */
const factsOf = (file: string): ArticleFacts => {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, "utf8"));
  const facts: ArticleFacts = {};
  for (const line of block?.[1].split(/\r?\n/) ?? []) {
    const match = /^(title|date|draft):\s*(.*)$/.exec(line);
    if (match === null) continue;
    const value = scalarOf(match[2].trim());
    if (value === undefined) continue;
    if (match[1] === "draft") facts.draft = value === "true";
    else facts[match[1] as "title" | "date"] = value;
  }
  return facts;
};

/** Every folder under `root`, the root first and each folder's sub-folders after it, with its `.mdx` and image files. */
export const listFolders = (root: string): StorageFolder[] => {
  const folders: StorageFolder[] = [];
  const walk = (path: string) => {
    const dir = join(root, ...path.split("/").filter(Boolean));
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    const files = entries.filter((entry) => entry.isFile() && ARTICLE_FILE.test(entry.name)).map((entry) => entry.name);
    const articles = Object.fromEntries(files.filter((name) => name.endsWith(".mdx")).map((name) => [name, factsOf(join(dir, name))]));
    const title = articles["index.mdx"]?.title;
    const others = entries.filter((entry) => entry.isFile() && !ARTICLE_FILE.test(entry.name)).map((entry) => entry.name);
    folders.push({ path, ...(title === undefined ? {} : { title }), files, articles, others });
    for (const entry of entries) if (entry.isDirectory() && SEGMENT.test(entry.name)) walk(path === "" ? entry.name : `${path}/${entry.name}`);
  };
  walk("");
  return folders;
};

/**
 * The articles that import a file — every `.mdx` under `root` with an
 * `import <name> from "<relative path>"` naming an image that, read from its
 * own folder, is `assetPath` (relative to `root`).
 */
const importersOf = (root: string, assetPath: string): string[] => {
  const importers: string[] = [];
  for (const folder of listFolders(root)) {
    for (const file of folder.files.filter((name) => name.endsWith(".mdx"))) {
      const path = folder.path === "" ? file : `${folder.path}/${file}`;
      const text = readFileSync(join(root, ...path.split("/")), "utf8");
      for (const match of text.matchAll(/^\s*import\s+[A-Za-z_$][\w$]*\s+from\s+["']([^"'\n]+\.(?:png|jpe?g|webp|gif))(?:\?[a-z]+)?["']/gim)) {
        const parts = folder.path === "" ? [] : folder.path.split("/");
        for (const part of match[1].split("/")) {
          if (part === "." || part === "") continue;
          if (part === "..") parts.pop();
          else parts.push(part);
        }
        if (parts.join("/") === assetPath) {
          importers.push(path);
          break;
        }
      }
    }
  }
  return importers;
};

const json = (status: number, value: unknown): StorageResponse => ({
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  body: JSON.stringify(value),
});

/** Why a request may not be answered — `undefined` when it may. */
export const refusalOf = (request: StorageRequest): string | undefined => {
  if (request.host === undefined || !LOOPBACK.test(request.host)) return "The MDX editor's storage answers on this machine's loopback address only.";
  const write = request.method !== "GET" && request.method !== "HEAD";
  if (request.origin !== undefined) {
    let origin: URL | undefined;
    try {
      origin = new URL(request.origin);
    } catch {
      origin = undefined;
    }
    // The page's own origin: the same host and port as the request was sent to.
    if (origin === undefined || (origin.protocol !== "http:" && origin.protocol !== "https:") || origin.host.toLowerCase() !== request.host.toLowerCase()) {
      return `Origin ${request.origin} may not use the MDX editor's storage.`;
    }
  } else if (write) {
    return "A write must come from the editor's own page (no Origin was sent).";
  }
  if (request.fetchSite !== undefined && request.fetchSite !== "same-origin") return `A ${request.fetchSite} request may not use the MDX editor's storage.`;
  return undefined;
};

/**
 * **The handler** — one request in, one response out, the files under
 * `root` written on the way. The plugin puts it behind the dev server's
 * middleware; the tests call it as it is, and behind `node:http`.
 */
export const createStorageHandler = ({ root, git }: StorageOptions) => {
  const handle = (request: StorageRequest): StorageResponse => {
    const refusal = refusalOf(request);
    if (refusal !== undefined) return json(403, { error: refusal });
    const route = request.url.split("?")[0];

    if (request.method === "GET" && route === "/folders") return json(200, { folders: listFolders(root) });
    if (request.method === "GET" && route === "/git-status") return json(200, gitStatusOf(root, git));
    if (request.method === "GET" && route === "/importers") {
      const path = new URLSearchParams(request.url.split("?")[1] ?? "").get("path") ?? "";
      try {
        resolveArticlePath(root, path);
      } catch (error) {
        if (error instanceof Refused) return json(400, { error: error.message });
        throw error;
      }
      return json(200, { importers: importersOf(root, path) });
    }
    if (request.method === "DELETE" && route === "/files") {
      if (!(request.contentType ?? "").startsWith("application/json")) return json(415, { error: "A delete is JSON: { paths, folders? }." });
      let payload: { paths?: unknown; folders?: unknown };
      try {
        payload = JSON.parse(request.body ?? "") as typeof payload;
      } catch {
        return json(400, { error: "The body is not JSON." });
      }
      const paths = Array.isArray(payload?.paths) ? payload.paths : [];
      const folderPaths = Array.isArray(payload?.folders) ? payload.folders : [];
      if (paths.length === 0 && folderPaths.length === 0) return json(400, { error: "Nothing to delete." });
      try {
        // Every path checked before any file goes: all of them, or none.
        const files = paths.map((path) => {
          const { absolute } = resolveArticlePath(root, path);
          if (!existsSync(absolute)) throw new Refused(`${String(path)} is not there.`);
          return { path: path as string, absolute };
        });
        const folders = folderPaths.map((path) => ({ path: path as string, absolute: resolveArticleFolder(root, path) }));
        for (const { absolute } of files) unlinkSync(absolute);
        // The deepest first, so a folder inside another one is gone before it.
        for (const { absolute } of [...folders].sort((a, b) => b.absolute.length - a.absolute.length)) {
          if (existsSync(absolute)) rmSync(absolute, { recursive: true });
        }
        return json(200, { deleted: files.map(({ path }) => path), deletedFolders: folders.map(({ path }) => path) });
      } catch (error) {
        if (error instanceof Refused) return json(400, { error: error.message });
        throw error;
      }
    }
    if (request.method === "PUT" && route === "/files") {
      if (!(request.contentType ?? "").startsWith("application/json")) return json(415, { error: "A write is JSON: { path, content, overwrite? }." });
      let payload: { path?: unknown; content?: unknown; encoding?: unknown; overwrite?: unknown };
      try {
        payload = JSON.parse(request.body ?? "") as typeof payload;
      } catch {
        return json(400, { error: "The body is not JSON." });
      }
      if (payload === null || typeof payload !== "object") return json(400, { error: "The body is not { path, content }." });
      if (typeof payload.content !== "string") return json(400, { error: "No content to write." });
      try {
        const { absolute, folders, name } = resolveArticlePath(root, payload.path);
        // An image is bytes, as base64; an article is text. Never the other way round.
        if (IMAGE.test(name) !== (payload.encoding === "base64")) return json(400, { error: `${String(payload.path)}: an image is sent as base64, an article as text.` });
        const path = payload.path as string;
        const exists = existsSync(absolute);
        if (exists && payload.overwrite !== true) return json(409, { error: `${path} is already there.`, exists: path });
        // Any folder not there yet, made with its stub index — outermost first.
        const foldersCreated: string[] = [];
        for (let depth = 1; depth <= folders.length; depth += 1) {
          const folder = folders.slice(0, depth);
          const dir = join(root, ...folder);
          if (existsSync(dir)) continue;
          mkdirSync(dir);
          writeFileSync(join(dir, "index.mdx"), stubIndexOf(folder.at(-1) ?? ""));
          foldersCreated.push(folder.join("/"));
        }
        writeFileSync(absolute, payload.encoding === "base64" ? Buffer.from(payload.content, "base64") : payload.content);
        return json(exists ? 200 : 201, { written: path, created: !exists, foldersCreated });
      } catch (error) {
        if (error instanceof Refused) return json(400, { error: error.message });
        throw error;
      }
    }
    return json(404, { error: `No ${request.method} ${route} here — GET /folders, /git-status, /importers; PUT and DELETE /files.` });
  };
  return handle;
};

/** A request's body, refused past `MAX_BODY_BYTES`. */
const readBody = (request: IncomingMessage): Promise<string> =>
  new Promise((done, fail) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let over = false;
    request.on("data", (chunk: Buffer) => {
      if (over) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        over = true;
        fail(new Refused(`The body is over ${MAX_BODY_BYTES / 1024 / 1024} MB.`));
        // Read the rest and drop it, so the 413 still reaches the browser.
        request.resume();
      } else chunks.push(chunk);
    });
    request.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
    request.on("error", fail);
  });

/**
 * The handler as `node:http` middleware — what the plugin mounts under
 * `MDX_EDITOR_PREFIX` (connect strips the prefix from `request.url`), and
 * what the tests put behind a server of their own. `log` hears each write
 * and delete.
 */
export const storageMiddleware = (options: StorageOptions & { log?: (line: string) => void }) => {
  const handle = createStorageHandler(options);
  return (request: IncomingMessage, response: ServerResponse) => {
    void (async () => {
      let result: StorageResponse;
      try {
        const header = (name: string) => (typeof request.headers[name] === "string" ? (request.headers[name] as string) : undefined);
        const method = request.method ?? "GET";
        const base: StorageRequest = {
          method,
          url: request.url ?? "/",
          origin: header("origin"),
          host: header("host"),
          fetchSite: header("sec-fetch-site"),
          contentType: header("content-type"),
        };
        // Who is asking is settled before a byte of the body is read.
        const refusal = refusalOf(base);
        result = refusal !== undefined ? json(403, { error: refusal }) : handle({ ...base, body: method === "PUT" || method === "DELETE" ? await readBody(request) : undefined });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        result = json(error instanceof Refused ? 413 : 500, { error: message });
      }
      response.writeHead(result.status, result.headers);
      response.end(result.body);
      if (result.status < 300 && (request.method === "PUT" || request.method === "DELETE")) {
        const body = JSON.parse(result.body ?? "{}") as { written?: string; deleted?: string[]; deletedFolders?: string[] };
        options.log?.(request.method === "PUT" ? `wrote ${body.written}` : `deleted ${[...(body.deleted ?? []), ...(body.deletedFolders ?? []).map((folder) => `${folder}/`)].join(", ")}`);
      }
    })();
  };
};

/**
 * **The Vite plugin** — `vite.config.ts` lists it always; it mounts the
 * handler only on the dev server (`apply: "serve"`) and only when the
 * editor is on (`VITE_MDX_EDITOR=1`, `.env.mdx-editor`), the same switch the
 * editor's routes read (`src/mdxEditor/enabled.ts`).
 */
export function mdxEditorStorage({ dir }: { dir: string }): Plugin {
  return {
    name: "mdx-editor-storage",
    apply: "serve",
    configureServer(server) {
      if (server.config.env.VITE_MDX_EDITOR !== "1") return;
      const root = resolve(server.config.root, dir);
      const logger = server.config.logger;
      server.middlewares.use(MDX_EDITOR_PREFIX, storageMiddleware({ root, log: (line) => logger.info(`mdx-editor: ${line} (${dir})`, { timestamp: true }) }));
      logger.info(`mdx-editor: the editor is on — /dev/mdx-editor, saving into ${dir}/ through ${MDX_EDITOR_PREFIX}/`);
    },
  };
}
