/**
 * **The Local folder's storage, inside Vite's dev server** (`.claude/rules/local-folder.md`) — what the studio's
 * Local folder (`src/views/machines/projects/localFolder*.ts`) reads and saves through. A Vite plugin
 * (`apply: "serve"`) that mounts a small JSON handler under `/__xstate-online-editor/` — and only when
 * `VITE_XSTATE_EDITOR_LOCAL=1` (`yarn local`, which is `vite --mode local-folder` reading `.env.local-folder`). Plain
 * `yarn dev`, Vitest, `vite preview` and `vite build` never mount it. Ported from the MDX editor's storage
 * (`~/projects/react-mdx-blog/plugins/mdxEditorStorage.ts`): the same guards, other routes.
 *
 * The folder is `XSTATE_EDITOR_DIR` (absolute, or relative to the repo; from the environment or an `.env` file),
 * `local-projects/` when unset, made when missing. **A project** is a folder of it holding `project.json` or
 * `main.ts`, at any depth ({@link MAX_PROJECT_DEPTH}) — the folders on the way to it, which are no projects, group
 * projects; its id is its path (`team/drafts/starter`), and a project's own folders are its files' (never a project in
 * a project). A folder from before the rename, its description still named `agentic-state.json`
 * ({@link LEGACY_META_FILE}), is read as one too, and that file kept under its name. In an address the id is one part,
 * `%`-encoded (`/projects/team%2Fdrafts%2Fstarter`).
 *
 *   GET    /projects       → { dir, projects: [{ id, title?, files }] } — every project, by id; `files` its paths
 *   GET    /projects/:id   → { id, title?, files: { <path>: <text> } } — 404 when it is no project
 *   POST   /projects       { id, title, files } → 201 { created, files } — a new folder (and the folders on the way)
 *                           with its project.json and files; 409 { error, exists } when anything of that name is there
 *   PATCH  /projects/:id   { title } → { renamed, title } — project.json's title, its other keys kept
 *   DELETE /projects/:id   {} → { deleted, files, folderRemoved, left } — its files (the types listed below) and its
 *                           project.json; the folder goes when nothing else is left in it, and so do the folders on
 *                           the way that it leaves empty
 *   POST   /moves          { id, to } → { moved, to } — the project's folder moved to the id `to` (another folder);
 *                           409 { error, exists } when anything is there; the folders it leaves empty go
 *   PUT    /files          { project, path, content, overwrite? } → 201/200 { written, created }; 409 { error, exists }
 *                           when the file is there and `overwrite` is not set
 *   DELETE /files          { project, paths } → { deleted } — all checked before any goes; emptied folders go too
 *
 * **What it refuses** (400, 404 for a project that is not there): a project id that is not a path of plain folder
 * names, a project folder that is a link or is in another project, a folder on the way that is a link; a path that is not relative, that leaves the project's folder (`..`, absolute, a
 * drive letter, a backslash, NUL, an empty part, a symlink pointing out, a link to nothing), a hidden part (`.git`)
 * or `node_modules`, a file that is not `.ts`, `.tsx`, `.mts`, `.js`, `.mjs`, `.json` or `.md`, and the project's own
 * `project.json` as a file (its routes write it); a body over {@link MAX_BODY_BYTES} (413). No git: the
 * folder's history is the reader's business.
 *
 * **Who it answers** (403 otherwise) — the dev server listens on loopback, but any page the developer has open on
 * any site can make the browser send a request to `127.0.0.1:8892`:
 *
 * - the `Host` must be a loopback name (`localhost`, `127.0.0.1`, `[::1]`), so a DNS-rebinding page whose name now
 *   points at 127.0.0.1 is refused;
 * - an `Origin`, when sent, must be **this server's own** (`http(s)://<Host>`), and a `Sec-Fetch-Site`, when sent,
 *   `same-origin`: a page elsewhere is refused, reads included. A write (anything but GET) must carry its `Origin`
 *   (every browser sends one on these methods) and be `Content-Type: application/json` — which no HTML form can send
 *   and which, cross-site, needs a CORS preflight this handler never grants: it sends no `Access-Control-*` header,
 *   and is mounted ahead of Vite's CORS middleware so that one adds none ({@link mountLocalFolder}).
 *
 * **Live reload**: the dev server's watcher (the folder added to it when it is outside the repo) tells the page
 * which project's files changed on disk, as a custom HMR event ({@link LOCAL_CHANGED_EVENT}, `{ project, paths }`),
 * a burst of changes sent once ({@link CHANGE_DELAY_MS}). A change the handler made itself is not sent back
 * ({@link createWriteLog}), so the page's own saves don't come back to it as changes.
 *
 * Node alone (`node:fs`, `node:http` types) — type-checked by `tsconfig.node.json`; `localProjectsStorage.test.ts`
 * beside it tests it.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { loadEnv, type Plugin, type ViteDevServer } from "vite";

/** Where the handler is mounted on the dev server. The app's `localFolderClient.ts` calls the same. */
export const LOCAL_PREFIX = "/__xstate-online-editor";
/** The HMR event a change on disk is sent as. The app's `localFolderStore.ts` listens for the same. */
export const LOCAL_CHANGED_EVENT = "xstate-online-editor:local-changed";
/** The folder when `XSTATE_EDITOR_DIR` names none, relative to the repo (gitignored). */
export const DEFAULT_DIR = "local-projects";
/** The largest body a request takes: a project's files, as JSON. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
/** A file larger than this is left out of a project's files (`GET /projects/:id`). */
export const MAX_FILE_BYTES = 1024 * 1024;
/** At most this many files are listed of one project, this many folders deep. */
export const MAX_FILES = 500;
const MAX_DEPTH = 8;
/** A burst of changes on disk is sent this long after its last one. */
export const CHANGE_DELAY_MS = 150;
/** A change on disk this soon after the handler wrote the same is its own write coming back. */
export const ECHO_MS = 3000;

/** A project's own description: its title (`{ "title": … }`). Never one of its files. */
export const META_FILE = "project.json";
/**
 * The description's name before the studio was renamed (agentic-state → xstate-online-editor): read when a folder
 * has no {@link META_FILE}, its title changed there, deleted with the project, never one of its files; never made anew.
 */
export const LEGACY_META_FILE = "agentic-state.json";
const META_FILES = [META_FILE, LEGACY_META_FILE];
/** The file a project runs; a folder with it is a project even without `project.json`. */
export const ENTRY_FILE = "main.ts";

/** A folder's name on the way to a project, and the project's: a letter or a digit, then letters, digits, `.`, `_`, `-`; 64 at most. */
const FOLDER_NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
/** A project is at most this many folders deep in the local folder, its own counted (`team/drafts/starter`: 3). */
export const MAX_PROJECT_DEPTH = 8;
/** A part of a file's path: letters, digits, `.`, `_`, `-`, not starting with `.` (nothing hidden). */
const SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
/** The files a project holds here. */
const FILE_TYPE = /\.(?:ts|tsx|mts|js|mjs|json|md)$/;
/** Folders never listed nor written into. */
const SKIPPED = new Set(["node_modules"]);

export type StorageRequest = {
  method: string;
  /** The request's path and query under the prefix — `/projects`. */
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

/** What the handler wrote or deleted, and when: the watcher's way to tell its own writes from the reader's. */
export type WriteLog = {
  /** `absolute` was written with `content`, or deleted (`null`). */
  record: (absolute: string, content: string | null) => void;
  /** Is the change on disk at `absolute` the handler's own: written (or deleted) by it a moment ago, and still so? */
  isEcho: (absolute: string) => boolean;
};

export type StorageOptions = {
  /** The local folder — the only place anything is read or written. */
  root: string;
  /** Where writes are noted for the watcher; none, nothing is noted. */
  writes?: WriteLog;
};

/** A project as `GET /projects` lists it: its id is its path (`team/starter`). */
export type ProjectSummary = { id: string; title?: string; files: string[] };

/** A refusal: its words, and its status (400 unless said). */
export class Refused extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** A loopback host, with or without a port: `localhost`, `127.0.0.1`, `[::1]`. */
const LOOPBACK = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

/** Whether `child` is `parent` or inside it. */
const inside = (parent: string, child: string): boolean => {
  const path = relative(parent, child);
  return path === "" || (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path));
};

/** The log the plugin keeps: each write's content (or its deletion) for {@link ECHO_MS}. `now` is the tests'. */
export function createWriteLog(now: () => number = Date.now): WriteLog {
  const entries = new Map<string, { content: string | null; at: number }>();
  return {
    record: (absolute, content) => {
      entries.set(absolute, { content, at: now() });
      // Old entries go as new ones come: the log never outgrows a burst of writes.
      for (const [path, entry] of entries) if (now() - entry.at > ECHO_MS) entries.delete(path);
    },
    isEcho: (absolute) => {
      const entry = entries.get(absolute);
      if (entry === undefined || now() - entry.at > ECHO_MS) return false;
      if (entry.content === null) return !existsSync(absolute);
      try {
        return readFileSync(absolute, "utf8") === entry.content;
      } catch {
        return false;
      }
    },
  };
}

/** `id` as a project's path (`team/starter`): its parts, or a `Refused` saying why not. */
export const checkProjectId = (id: unknown): string[] => {
  const parts = typeof id === "string" ? id.split("/") : [];
  if (parts.length === 0 || parts.some((part) => !FOLDER_NAME.test(part) || SKIPPED.has(part))) {
    throw new Refused(
      `${String(id)}: not a project's path — folder names separated by "/", each a letter or a digit, then letters, digits, ".", "_" and "-" (64 at most).`,
    );
  }
  if (parts.length > MAX_PROJECT_DEPTH) throw new Refused(`${String(id)}: more than ${MAX_PROJECT_DEPTH} folders deep.`);
  return parts;
};

/**
 * **The path guard, on its own**: `path` (relative to a project's folder, `/`-separated) as its parts — or a
 * `Refused` saying why not. Nothing on disk is read.
 */
export const checkFilePath = (path: unknown): string[] => {
  if (typeof path !== "string" || path.trim() === "") throw new Refused("No file path.");
  if (path.includes("\0") || path.includes("\\")) throw new Refused(`${path}: not a path in the project — use / between folders.`);
  if (path.startsWith("/") || isAbsolute(path) || /^[A-Za-z]:/.test(path)) throw new Refused(`${path}: an absolute path — give it relative to the project's folder.`);
  const parts = path.split("/");
  if (parts.some((part) => part === ".." || part === "." || part === "")) throw new Refused(`${path}: leaves the project's folder or has an empty folder name.`);
  const bad = parts.find((part) => !SEGMENT.test(part) || SKIPPED.has(part));
  if (bad !== undefined) throw new Refused(`${path}: "${bad}" is not a plain name — letters, digits, ".", "_" and "-", not starting with "." (and never node_modules).`);
  if (!FILE_TYPE.test(parts.at(-1) ?? "")) throw new Refused(`${path}: only .ts, .tsx, .mts, .js, .mjs, .json and .md files are written.`);
  if (META_FILES.includes(path)) throw new Refused(`${path} describes the project: its title is changed by renaming the project.`);
  return parts;
};

/**
 * **The folder guard**: the project `id`'s folder under `root` — there (unless `mustExist` is false), a folder and
 * no link, every folder on the way a folder, no link and no project (a project's folders are its files'), and, its
 * links followed, still under `root`.
 */
export const resolveProjectFolder = (root: string, id: unknown, { mustExist = true } = {}): string => {
  const parts = checkProjectId(id);
  const base = resolve(root);
  for (let depth = 1; depth < parts.length; depth++) {
    const on = join(base, ...parts.slice(0, depth));
    const way = lstatSync(on, { throwIfNoEntry: false });
    if (way === undefined) break;
    if (way.isSymbolicLink() || !way.isDirectory()) throw new Refused(`${String(id)}: ${parts.slice(0, depth).join("/")} is a link or a file, not a folder.`);
    if (isProject(on)) throw new Refused(`${String(id)}: inside the project ${parts.slice(0, depth).join("/")} — a project's folders are its files'.`);
  }
  const absolute = join(base, ...parts);
  const found = lstatSync(absolute, { throwIfNoEntry: false });
  if (found === undefined) {
    if (mustExist) throw new Refused(`${String(id)}: no such project in the local folder.`, 404);
    return absolute;
  }
  if (found.isSymbolicLink() || !found.isDirectory()) throw new Refused(`${String(id)}: not a project's folder (a link, or a file).`);
  if (!inside(realpathSync(base), realpathSync(absolute))) throw new Refused(`${String(id)}: leads out of the local folder.`);
  return absolute;
};

const isPlainFile = (file: string): boolean => lstatSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Is the folder a project: a `project.json` (or its old name) or a `main.ts` in it, each a plain file? */
const isProject = (folder: string): boolean => [...META_FILES, ENTRY_FILE].some((name) => isPlainFile(join(folder, name)));

/** The project's description, as a path: its `project.json`, else its old `agentic-state.json` when that is there. */
const metaFileOf = (folder: string): string =>
  isPlainFile(join(folder, META_FILE)) || !isPlainFile(join(folder, LEGACY_META_FILE)) ? join(folder, META_FILE) : join(folder, LEGACY_META_FILE);

/**
 * **The path guard, on disk**: `path` in the project `project` resolved to the file it names — or a `Refused`
 * saying why not. Lexically as {@link checkFilePath}; on disk, the project must be one, and the nearest part of the
 * path that exists must, with its symlinks followed, still be in the project's folder.
 */
export const resolveProjectFile = (root: string, project: unknown, path: unknown): { folder: string; absolute: string } => {
  const folder = resolveProjectFolder(root, project);
  if (!isProject(folder)) throw new Refused(`${String(project)}: not a project — it has neither ${META_FILE} nor ${ENTRY_FILE}.`, 404);
  const parts = checkFilePath(path);
  const absolute = join(folder, ...parts);
  if (!inside(folder, absolute)) throw new Refused(`${String(path)}: leaves the project's folder.`);
  const link = lstatSync(absolute, { throwIfNoEntry: false });
  // A link to nowhere: writing through it would make its target, wherever that is.
  if (link?.isSymbolicLink() === true && !existsSync(absolute)) throw new Refused(`${String(path)}: is a link to nothing.`);
  let existing = absolute;
  while (!existsSync(existing) && existing !== folder) existing = dirname(existing);
  if (!inside(realpathSync(folder), realpathSync(existing))) throw new Refused(`${String(path)}: leads out of the project's folder through a link.`);
  if (existsSync(absolute) && !statSync(absolute).isFile()) throw new Refused(`${String(path)}: is a folder, not a file.`);
  return { folder, absolute };
};

/** A project's title from its `project.json`: a string, or an `{ en }` object's English; none when unreadable. */
const titleOf = (folder: string): string | undefined => {
  const file = metaFileOf(folder);
  if (lstatSync(file, { throwIfNoEntry: false })?.isFile() !== true || statSync(file).size > MAX_FILE_BYTES) return undefined;
  try {
    const meta = JSON.parse(readFileSync(file, "utf8")) as { title?: unknown };
    const title = meta?.title;
    if (typeof title === "string") return title;
    if (typeof title === "object" && title !== null && typeof (title as { en?: unknown }).en === "string") return (title as { en: string }).en;
  } catch {
    // Not JSON: the folder's name stands in.
  }
  return undefined;
};

/**
 * A project's files, as paths: every file of a type it holds, at any depth up to `MAX_DEPTH`, in path order — never
 * through a link, never a hidden one or `node_modules`, never its `project.json`; {@link MAX_FILES} at most.
 */
export const filesOf = (folder: string): string[] => {
  const files: string[] = [];
  const walk = (parts: string[]) => {
    if (parts.length > MAX_DEPTH) return;
    const entries = readdirSync(join(folder, ...parts), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= MAX_FILES) return;
      if (!SEGMENT.test(entry.name) || SKIPPED.has(entry.name) || entry.isSymbolicLink()) continue;
      const path = [...parts, entry.name];
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && FILE_TYPE.test(entry.name) && !META_FILES.includes(path.join("/"))) files.push(path.join("/"));
    }
  };
  walk([]);
  return files.sort((a, b) => a.localeCompare(b));
};

/**
 * Every project in the local folder, by id — its path, at any depth up to {@link MAX_PROJECT_DEPTH}, never through a
 * link, never into a project (its folders are its files') — its title (when it says one) and its files' paths.
 */
export const listProjects = (root: string): ProjectSummary[] => {
  const projects: ProjectSummary[] = [];
  const walk = (parts: string[]) => {
    const entries = readdirSync(join(root, ...parts), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || !FOLDER_NAME.test(entry.name) || SKIPPED.has(entry.name)) continue;
      const path = [...parts, entry.name];
      const folder = join(root, ...path);
      if (isProject(folder)) {
        const title = titleOf(folder);
        projects.push({ id: path.join("/"), ...(title === undefined ? {} : { title }), files: filesOf(folder) });
      } else if (path.length < MAX_PROJECT_DEPTH) walk(path);
    }
  };
  walk([]);
  return projects.sort((a, b) => a.id.localeCompare(b.id));
};

/** A project's files with their text (a file over {@link MAX_FILE_BYTES} left out), and its title. */
export const readProject = (root: string, id: unknown): { id: string; title?: string; files: Record<string, string> } => {
  const folder = resolveProjectFolder(root, id);
  if (!isProject(folder)) throw new Refused(`${String(id)}: not a project — it has neither ${META_FILE} nor ${ENTRY_FILE}.`, 404);
  const files: Record<string, string> = {};
  for (const path of filesOf(folder)) {
    const absolute = join(folder, ...path.split("/"));
    if (statSync(absolute).size <= MAX_FILE_BYTES) files[path] = readFileSync(absolute, "utf8");
  }
  const title = titleOf(folder);
  return { id: id as string, ...(title === undefined ? {} : { title }), files };
};

/** The folders between `absolute`'s and `folder` (excluded) that are empty now, removed — the deepest first (a file's in its project; a project's in the local folder). */
const pruneEmpty = (folder: string, absolute: string) => {
  for (let dir = dirname(absolute); dir !== folder && inside(folder, dir); dir = dirname(dir)) {
    if (readdirSync(dir).length > 0) return;
    rmdirSync(dir);
  }
};

/** `%`-decoded, or as it is when it isn't valid. */
const uriDecoded = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const json = (status: number, value: unknown): StorageResponse => ({
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  body: JSON.stringify(value),
});

/** Why a request may not be answered — `undefined` when it may. */
export const refusalOf = (request: StorageRequest): string | undefined => {
  if (request.host === undefined || !LOOPBACK.test(request.host)) return "The local folder's storage answers on this machine's loopback address only.";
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
      return `Origin ${request.origin} may not use the local folder's storage.`;
    }
  } else if (write) {
    return "A write must come from the studio's own page (no Origin was sent).";
  }
  if (request.fetchSite !== undefined && request.fetchSite !== "same-origin") return `A ${request.fetchSite} request may not use the local folder's storage.`;
  return undefined;
};

/** A string → string map, or `undefined`. */
const filesFrom = (value: unknown): Record<string, string> | undefined => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  return Object.values(value).every((text) => typeof text === "string") ? (value as Record<string, string>) : undefined;
};

/** A title the reader may give: words, 200 characters at most, no line break. */
const titleFrom = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" && value.length <= 200 && !/[\r\n\0]/.test(value) ? value.trim() : undefined;

/**
 * **The handler** — one request in, one response out, the files under `root` written on the way. The plugin puts it
 * behind the dev server's middleware; the tests call it as it is, and behind `node:http`.
 */
export const createStorageHandler = ({ root, writes }: StorageOptions) => {
  const write = (absolute: string, content: string) => {
    mkdirSync(dirname(absolute), { recursive: true });
    // Noted first: the watcher may hear the write before `writeFileSync` returns.
    writes?.record(absolute, content);
    writeFileSync(absolute, content);
  };
  const remove = (absolute: string) => {
    writes?.record(absolute, null);
    unlinkSync(absolute);
  };

  const routes = (request: StorageRequest, payload: Record<string, unknown>): StorageResponse => {
    const route = request.url.split("?")[0];
    const one = /^\/projects\/(.+)$/.exec(route);
    // Left as sent when it doesn't decode: the id's own check refuses it.
    const id = one === null ? undefined : uriDecoded(one[1]);

    if (request.method === "GET" && route === "/projects") return json(200, { dir: root, projects: listProjects(root) });
    if (request.method === "GET" && id !== undefined) return json(200, readProject(root, id));

    if (request.method === "POST" && route === "/moves") {
      const from = resolveProjectFolder(root, payload.id);
      if (!isProject(from)) throw new Refused(`${String(payload.id)}: not a project.`, 404);
      const to = checkProjectId(payload.to).join("/");
      const id = payload.id as string;
      if (to === id || to.startsWith(`${id}/`)) throw new Refused(`${to}: a project can't move into itself.`);
      const target = resolveProjectFolder(root, to, { mustExist: false });
      if (lstatSync(target, { throwIfNoEntry: false }) !== undefined) return json(409, { error: `${to} is already in the local folder.`, exists: to });
      mkdirSync(dirname(target), { recursive: true });
      // Every file noted gone from one place and come in the other, so the watcher doesn't send the move back.
      for (const path of [...filesOf(from), ...META_FILES.filter((name) => isPlainFile(join(from, name)))]) {
        const parts = path.split("/");
        writes?.record(join(from, ...parts), null);
        writes?.record(join(target, ...parts), readFileSync(join(from, ...parts), "utf8"));
      }
      renameSync(from, target);
      pruneEmpty(resolve(root), from);
      return json(200, { moved: id, to });
    }

    if (request.method === "POST" && route === "/projects") {
      const made = checkProjectId(payload.id).join("/");
      const title = titleFrom(payload.title);
      if (title === undefined) throw new Refused("A project needs a title: words, on one line, 200 characters at most.");
      const files = filesFrom(payload.files);
      if (files === undefined) throw new Refused("A project's files are { <path>: <text> }.");
      // Every path checked before anything is made.
      const parts = Object.keys(files).map((path) => [path, checkFilePath(path)] as const);
      const folder = resolveProjectFolder(root, made, { mustExist: false });
      if (lstatSync(folder, { throwIfNoEntry: false }) !== undefined) return json(409, { error: `${made} is already in the local folder.`, exists: made });
      mkdirSync(folder, { recursive: true });
      write(join(folder, META_FILE), `${JSON.stringify({ title }, null, 2)}\n`);
      for (const [path, segments] of parts) write(join(folder, ...segments), files[path]);
      return json(201, { created: made, files: parts.map(([path]) => path) });
    }

    if (request.method === "PATCH" && id !== undefined) {
      const folder = resolveProjectFolder(root, id);
      if (!isProject(folder)) throw new Refused(`${id}: not a project.`, 404);
      const title = titleFrom(payload.title);
      if (title === undefined) throw new Refused("A project needs a title: words, on one line, 200 characters at most.");
      const file = metaFileOf(folder);
      const found = lstatSync(file, { throwIfNoEntry: false });
      if (found !== undefined && !found.isFile()) throw new Refused(`${id}/${basename(file)}: not a plain file.`);
      let meta: Record<string, unknown> = {};
      try {
        const parsed: unknown = found === undefined ? {} : JSON.parse(readFileSync(file, "utf8"));
        if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) meta = parsed as Record<string, unknown>;
      } catch {
        // Not JSON: made anew, with the title.
      }
      write(file, `${JSON.stringify({ ...meta, title }, null, 2)}\n`);
      return json(200, { renamed: id, title });
    }

    if (request.method === "DELETE" && id !== undefined) {
      const folder = resolveProjectFolder(root, id);
      if (!isProject(folder)) throw new Refused(`${id}: not a project.`, 404);
      // Only what the studio holds: its files and its description. Anything else stays, and so does the folder then.
      const files = filesOf(folder);
      for (const path of files) {
        const absolute = join(folder, ...path.split("/"));
        remove(absolute);
        pruneEmpty(folder, absolute);
      }
      for (const name of META_FILES) if (isPlainFile(join(folder, name))) remove(join(folder, name));
      const left = readdirSync(folder);
      if (left.length === 0) {
        rmdirSync(folder);
        // The folders it was in, when it was all they held.
        pruneEmpty(resolve(root), folder);
      }
      return json(200, { deleted: id, files, folderRemoved: left.length === 0, left });
    }

    if (request.method === "PUT" && route === "/files") {
      if (typeof payload.content !== "string") throw new Refused("No content to write.");
      const { absolute } = resolveProjectFile(root, payload.project, payload.path);
      const path = payload.path as string;
      const exists = existsSync(absolute);
      if (exists && payload.overwrite !== true) return json(409, { error: `${path} is already in ${String(payload.project)}.`, exists: path });
      write(absolute, payload.content);
      return json(exists ? 200 : 201, { written: path, created: !exists });
    }

    if (request.method === "DELETE" && route === "/files") {
      const paths = Array.isArray(payload.paths) ? payload.paths : [];
      if (paths.length === 0) throw new Refused("Nothing to delete.");
      // Every path checked before any file goes: all of them, or none.
      const found = paths.map((path) => {
        const { folder, absolute } = resolveProjectFile(root, payload.project, path);
        if (!existsSync(absolute)) throw new Refused(`${String(path)} is not in ${String(payload.project)}.`);
        return { path: path as string, folder, absolute };
      });
      for (const { folder, absolute } of found) {
        remove(absolute);
        pruneEmpty(folder, absolute);
      }
      return json(200, { deleted: found.map(({ path }) => path) });
    }

    return json(404, { error: `No ${request.method} ${route} here — GET, POST /projects; GET, PATCH, DELETE /projects/:id; POST /moves; PUT, DELETE /files.` });
  };

  return (request: StorageRequest): StorageResponse => {
    const refusal = refusalOf(request);
    if (refusal !== undefined) return json(403, { error: refusal });
    let payload: Record<string, unknown> = {};
    if (request.method !== "GET" && request.method !== "HEAD") {
      if (!(request.contentType ?? "").startsWith("application/json")) return json(415, { error: "A write is JSON (Content-Type: application/json)." });
      try {
        const parsed: unknown = JSON.parse(request.body ?? "");
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return json(400, { error: "The body is not a JSON object." });
        payload = parsed as Record<string, unknown>;
      } catch {
        return json(400, { error: "The body is not JSON." });
      }
    }
    try {
      return routes(request, payload);
    } catch (error) {
      if (error instanceof Refused) return json(error.status, { error: error.message });
      throw error;
    }
  };
};

/** A request's body, refused past {@link MAX_BODY_BYTES}. */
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
        fail(new Refused(`The body is over ${MAX_BODY_BYTES / 1024 / 1024} MB.`, 413));
        // Read the rest and drop it, so the 413 still reaches the browser.
        request.resume();
      } else chunks.push(chunk);
    });
    request.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
    request.on("error", fail);
  });

/**
 * The handler as `node:http` middleware — what the plugin mounts under {@link LOCAL_PREFIX} (connect strips the
 * prefix from `request.url`), and what the tests put behind a server of their own. `log` hears each write.
 */
export const storageMiddleware = (options: StorageOptions & { log?: (line: string) => void }) => {
  const handle = createStorageHandler(options);
  return (request: IncomingMessage, response: ServerResponse) => {
    void (async () => {
      let result: StorageResponse;
      const method = request.method ?? "GET";
      try {
        const header = (name: string) => (typeof request.headers[name] === "string" ? (request.headers[name] as string) : undefined);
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
        result = refusal !== undefined ? json(403, { error: refusal }) : handle({ ...base, body: method === "GET" || method === "HEAD" ? undefined : await readBody(request) });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        result = json(error instanceof Refused ? error.status : 500, { error: message });
      }
      response.writeHead(result.status, result.headers);
      response.end(result.body);
      if (result.status < 300 && method !== "GET" && method !== "HEAD") options.log?.(`${method} ${(request.url ?? "/").split("?")[0]}`);
    })();
  };
};

/**
 * What the page is told of a change on disk: the project's (its id, its paths changed), or, `project` `null`, of files
 * in no project now (a project's folder moved or deleted under it, a project made in it) — the page reads the list again.
 */
export type LocalChange = { project: string | null; paths: string[] };

/**
 * **The watcher's side**: a listener for the dev server's watcher (`server.watcher.on("all", …)`) that hears every
 * file event under `root`, keeps those of a project's files (its types, its `project.json`; nothing hidden,
 * nothing in `node_modules`) that the handler did not make itself ({@link WriteLog}), and sends them, a project at a
 * time, {@link CHANGE_DELAY_MS} after the last one of a burst. The project is the nearest folder on the way that is
 * one now; a file in none (its project gone, or not one yet) is sent as the folder's (`project: null`), once a burst.
 */
export function changeNotifier({ root, writes, send, delayMs = CHANGE_DELAY_MS }: { root: string; writes?: WriteLog; send: (change: LocalChange) => void; delayMs?: number }) {
  const base = resolve(root);
  /** Changed paths by project id; the folder's own (no project) under `null`. */
  const pending = new Map<string | null, Set<string>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    for (const [project, paths] of pending) send({ project, paths: [...paths].sort() });
    pending.clear();
  };
  return (event: string, file: string) => {
    if (event !== "add" && event !== "change" && event !== "unlink") return;
    const absolute = resolve(file);
    if (!inside(base, absolute) || absolute === base) return;
    const all = relative(base, absolute).split(sep);
    // A file of the folder's own, not in a folder: never a project's.
    if (all.length < 2) return;
    if (all.some((part) => !SEGMENT.test(part) || SKIPPED.has(part)) || !FILE_TYPE.test(all.at(-1) ?? "")) return;
    if (writes?.isEcho(absolute) === true) return;
    // The nearest folder on the way that is a project now (never one in a project: the first found is it).
    let at = 1;
    while (at < all.length && !(at <= MAX_PROJECT_DEPTH && all.slice(0, at).every((part) => FOLDER_NAME.test(part)) && isProject(join(base, ...all.slice(0, at))))) at++;
    const project = at < all.length ? all.slice(0, at).join("/") : null;
    const paths = pending.get(project) ?? new Set<string>();
    paths.add((project === null ? all : all.slice(at)).join("/"));
    pending.set(project, paths);
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  };
}

/** The folder the plugin serves: `XSTATE_EDITOR_DIR` (absolute, or relative to `repo`), else {@link DEFAULT_DIR}. */
export const localFolderOf = (repo: string, dir: string | undefined): string => resolve(repo, dir === undefined || dir.trim() === "" ? DEFAULT_DIR : dir.trim());

/** What {@link mountLocalFolder} needs of the dev server: its middleware stack, its watcher, its socket, its logger. */
export type LocalFolderServer = Pick<ViteDevServer, "middlewares" | "watcher" | "ws"> & { config: Pick<ViteDevServer["config"], "root" | "logger"> };

/**
 * **The handler and the watcher on a dev server**, over the folder `root` (made when missing).
 *
 * The handler is put in the middleware stack **before Vite's own CORS middleware**: Vite (8) runs that one ahead of
 * every plugin's, and its default reflects any loopback origin — it would answer another local port's preflight and
 * stamp `Access-Control-Allow-Origin` on the handler's answers. Ahead of it, under its prefix, the handler alone
 * answers (an `OPTIONS` included: a 403 from elsewhere, a 404 from its own page), with no `Access-Control-*` header.
 * Vite's `allowedHosts` check is after it too; the handler's own loopback check is the stricter.
 */
export function mountLocalFolder(server: LocalFolderServer, root: string) {
  mkdirSync(root, { recursive: true });
  const logger = server.config.logger;
  const writes = createWriteLog();
  const handle = storageMiddleware({ root, writes, log: (line) => logger.info(`local folder: ${line}`, { timestamp: true }) });
  const stack = server.middlewares.stack;
  const cors = stack.findIndex((layer) => (layer.handle as { name?: string }).name === "corsMiddleware");
  stack.splice(cors === -1 ? 0 : cors, 0, { route: LOCAL_PREFIX, handle });
  // Inside the repo the dev server already watches it; outside, it is added.
  if (!inside(server.config.root, root)) server.watcher.add(root);
  server.watcher.on(
    "all",
    changeNotifier({
      root,
      writes,
      send: (change) => {
        logger.info(`local folder: changed on disk — ${change.project}: ${change.paths.join(", ")}`, { timestamp: true });
        server.ws.send({ type: "custom", event: LOCAL_CHANGED_EVENT, data: change });
      },
    }),
  );
  logger.info(`local folder: on — the projects in ${root}, through ${LOCAL_PREFIX}/`);
}

/**
 * **The Vite plugin** — `vite.config.ts` lists it always; it mounts the handler only on the dev server
 * (`apply: "serve"`) and only when the Local folder is on (`VITE_XSTATE_EDITOR_LOCAL=1`, `.env.local-folder`), the
 * same switch the app reads (`src/views/machines/projects/localFolder.ts`) — never under Vitest, whatever its
 * environment says.
 */
export function localProjectsStorage(): Plugin {
  return {
    name: "xstate-online-editor-local-projects",
    apply: "serve",
    configureServer(server) {
      if (server.config.env.VITE_XSTATE_EDITOR_LOCAL !== "1" || process.env.VITEST !== undefined) return;
      const envDir = typeof server.config.envDir === "string" ? server.config.envDir : server.config.root;
      const { XSTATE_EDITOR_DIR } = loadEnv(server.config.mode, envDir, "XSTATE_EDITOR_");
      mountLocalFolder(server, localFolderOf(server.config.root, XSTATE_EDITOR_DIR));
    },
  };
}

/**
 * **The build's check that none of it ships** (`apply: "build"`): the online version is front only, so a chunk that
 * names {@link LOCAL_PREFIX} or {@link LOCAL_CHANGED_EVENT} means the Local folder's code was not left out (its
 * switch, `LOCAL_FOLDER_ENABLED`, is `false` in a build and its `import()` is dropped): the build fails.
 */
export function localFolderStaysOut(): Plugin {
  return {
    name: "xstate-online-editor-local-folder-stays-out",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const [name, chunk] of Object.entries(bundle)) {
        const text = chunk.type === "chunk" ? chunk.code : typeof chunk.source === "string" ? chunk.source : "";
        for (const marker of [LOCAL_PREFIX, LOCAL_CHANGED_EVENT]) {
          if (text.includes(marker)) this.error(`${name} names ${marker}: the Local folder's code is in the build. It must stay behind LOCAL_FOLDER_ENABLED (.claude/rules/local-folder.md).`);
        }
      }
    },
  };
}
