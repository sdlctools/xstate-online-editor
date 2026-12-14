/**
 * **The Local folder's storage, inside Vite's dev server** (`.claude/rules/local-folder.md`) — what the studio's
 * Local folder (`src/views/machines/projects/localFolder*.ts`) reads and saves through. A Vite plugin
 * (`apply: "serve"`) that mounts a small JSON handler under `/__xstate-online-editor/` — and only when
 * `VITE_XSTATE_EDITOR_LOCAL=1` (`yarn local`, which is `vite --mode local-folder` reading `.env.local-folder`). Plain
 * `yarn dev`, Vitest, `vite preview` and `vite build` never mount it. Ported from the MDX editor's storage
 * (`~/projects/react-mdx-blog/plugins/mdxEditorStorage.ts`): the same guards, other routes.
 *
 * The folder is `XSTATE_EDITOR_DIR` (absolute, or relative to the repo; from the environment or an `.env` file),
 * `local-projects/` when unset, made when missing. It holds **the projects' tree** as the studio has it everywhere
 * (`src/views/machines/projects/projectPaths.ts`, imported here, so the browser and the disk judge a name alike):
 * folders at any depth ({@link MAX_DEPTH}), and **a project is a folder holding `project.json`** — or, from before the
 * rename, `agentic-state.json` ({@link LEGACY_META_FILE}), read and kept under its name. Its id is its path
 * (`team/drafts/starter`); its own folders are its files' and the empty ones it keeps (never a project in a project).
 * In an address the id is `%`-encoded (`/projects/team%2Fdrafts%2Fstarter`).
 *
 *   GET    /tree           → { dir, folders, projects: [{ path, meta, files, folders? }] } — every folder that is no
 *                           project (empty ones too) and every project: its `project.json` as an object, its files'
 *                           paths, its own empty folders (the deepest of each line; absent when none)
 *   GET    /projects/:path → { path, meta, files: { <file>: <text> }, folders? } — 404 when it is no project
 *   POST   /projects       { path, meta, files, folders? } → 201 { created } — a new project (the folders on the way
 *                           made, and its empty ones); 409 { error, exists } when anything is there
 *   PUT    /meta           { path, meta } → { written } — the project's `project.json`, as sent
 *   POST   /folders        { path } → 201 { created } — a folder (and the folders on the way); 409 when anything is there
 *   POST   /moves          { from, to } → { moved, to } — a project or a folder renamed to `to`; 409 when anything is
 *                           there; never into itself nor into a project
 *   DELETE /entries        { path } → { deleted, files, left } — a project: its files (the types listed below) and its
 *                           `project.json`, its folder when nothing else is left; a folder: each project in it so, then
 *                           its folders left empty. Anything else stays (`left`)
 *   PUT    /files          { project, path, content, overwrite? } → 201/200 { written, created }; 409 { error, exists }
 *                           when the file is there and `overwrite` is not set
 *   DELETE /files          { project, paths } → { deleted } — all checked before any goes; the folders they leave
 *                           empty stay, as a file system's do (`/project-folders` keeps or removes them)
 *   PUT    /project-folders { project, folders } → { made, removed } — the project's empty folders as `folders` says:
 *                           each made (with the ones on the way); one of its folders that is empty now and is neither
 *                           listed nor on the way to one, removed (only an empty one: anything else stays)
 *
 * **What it refuses** (400, 404 for a project or folder that is not there): a path that is not one of plain names, a
 * folder that is a link, a folder on the way that is a link, a file or a project; a file's path that leaves its
 * project (`..`, absolute, a drive letter, a backslash, NUL, an empty part, a symlink pointing out, a link to nothing),
 * a hidden part (`.git`) or `node_modules`, a file that is not `.ts`, `.tsx`, `.mts`, `.js`, `.mjs`, `.json` or `.md`,
 * and the project's own `project.json` as a file (its route writes it); a body over {@link MAX_BODY_BYTES} (413). No
 * git: the folder's history is the reader's business.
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
 * a burst of changes sent once ({@link CHANGE_DELAY_MS}) — a folder of a project's made or gone among them; a change in
 * no project (a folder made, moved or deleted) as `project: null`. A change the handler made itself is not sent back ({@link createWriteLog}), so the page's own saves
 * don't come back to it as changes.
 *
 * Node alone (`node:fs`, `node:http` types) — type-checked by `tsconfig.node.json`; `localProjectsStorage.test.ts`
 * beside it tests it.
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { loadEnv, type Plugin, type ViteDevServer } from "vite";

import {
  FILE_SEGMENT,
  FILE_TYPE,
  filePathProblem,
  isWithin,
  LEGACY_META_FILE,
  MAX_DEPTH,
  META_FILE,
  META_FILES,
  NAME,
  pathProblem,
  projectFolderProblem,
  SKIPPED_NAMES,
} from "../src/views/machines/projects/projectPaths.ts";

export { LEGACY_META_FILE, MAX_DEPTH, META_FILE };

/** Where the handler is mounted on the dev server. The app's `localFolderClient.ts` calls the same. */
export const LOCAL_PREFIX = "/__xstate-online-editor";
/** The HMR event a change on disk is sent as. The app's `localFolderStore.ts` listens for the same. */
export const LOCAL_CHANGED_EVENT = "xstate-online-editor:local-changed";
/** The folder when `XSTATE_EDITOR_DIR` names none, relative to the repo (gitignored). */
export const DEFAULT_DIR = "local-projects";
/** The largest body a request takes: a project's files, as JSON. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
/** A file larger than this is left out of a project's files (`GET /projects/:path`). */
export const MAX_FILE_BYTES = 1024 * 1024;
/** At most this many files are listed of one project, this many folders deep. */
export const MAX_FILES = 500;
const MAX_FILE_DEPTH = 8;
/** At most this many files are noted for the watcher when a folder moves (more come back as changes: harmless). */
const MAX_NOTED = 5000;
/** A burst of changes on disk is sent this long after its last one. */
export const CHANGE_DELAY_MS = 150;
/** A change on disk this soon after the handler wrote the same is its own write coming back. */
export const ECHO_MS = 3000;

export type StorageRequest = {
  method: string;
  /** The request's path and query under the prefix — `/tree`. */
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

/** A project as `GET /tree` lists it: its path, its `project.json` as an object, its files' paths, its empty folders. */
export type ProjectSummary = { path: string; meta: Record<string, unknown>; files: string[]; folders?: string[] };
/** The tree: every folder that is no project (empty ones too), every project. */
export type TreeSummary = { folders: string[]; projects: ProjectSummary[] };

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

/** What a write log notes for a folder the handler made (its content, for a file; `null`, anything removed). */
export const FOLDER_MADE = "\u0000folder";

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
      if (entry.content === FOLDER_MADE) return statSync(absolute, { throwIfNoEntry: false })?.isDirectory() === true;
      try {
        return readFileSync(absolute, "utf8") === entry.content;
      } catch {
        return false;
      }
    },
  };
}

const PATH_WORDS = {
  empty: "no path",
  invalid: 'not a path of plain names — each a letter or a digit, then letters, digits, ".", "_" and "-" (64 at most), never node_modules',
  tooDeep: `more than ${MAX_DEPTH} folders deep`,
} as const;

/** `path` as a folder's or a project's (`team/starter`): its parts, or a `Refused` saying why not. */
export const checkPath = (path: unknown): string[] => {
  const problem = typeof path === "string" ? pathProblem(path) : "empty";
  if (problem !== null) throw new Refused(`${String(path)}: ${PATH_WORDS[problem]}.`);
  return (path as string).split("/");
};

const FILE_WORDS = {
  empty: "No file path.",
  outside: "leaves the project's folder — give it relative to the project, with / between folders.",
  invalid: 'is not of plain names — letters, digits, ".", "_" and "-", not starting with "." (and never node_modules).',
  type: "only .ts, .tsx, .mts, .js, .mjs, .json and .md files are written.",
  reserved: "describes the project: it is written through its own route.",
} as const;

/**
 * **The path guard, on its own**: `path` (relative to a project's folder, `/`-separated) as its parts — or a
 * `Refused` saying why not. Nothing on disk is read.
 */
export const checkFilePath = (path: unknown): string[] => {
  const problem = typeof path === "string" ? filePathProblem(path) : "empty";
  if (problem === "empty") throw new Refused(FILE_WORDS.empty);
  if (problem !== null) throw new Refused(`${String(path)}: ${FILE_WORDS[problem]}`);
  return (path as string).split("/");
};

const FOLDER_WORDS = {
  empty: "No folder path.",
  outside: "leaves the project's folder — give it relative to the project, with / between folders.",
  invalid: 'is not of plain names — letters, digits, ".", "_" and "-", not starting with "." (and never node_modules).',
} as const;

/** A project's own folder's path, checked (`projectPaths.ts`' `projectFolderProblem`): its parts, or a `Refused`. */
export const checkProjectFolderPath = (path: unknown): string[] => {
  const problem = typeof path === "string" ? projectFolderProblem(path) : "empty";
  if (problem === "empty") throw new Refused(FOLDER_WORDS.empty);
  if (problem !== null) throw new Refused(`${String(path)}: ${FOLDER_WORDS[problem]}`);
  return (path as string).split("/");
};

const isPlainFile = (file: string): boolean => lstatSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Is the folder a project: a `project.json` (or its old name) in it, a plain file? */
const isProject = (folder: string): boolean => META_FILES.some((name) => isPlainFile(join(folder, name)));

/**
 * **The folder guard**: `path`'s folder under `root` — every folder on the way a folder, no link and no project (a
 * project's folders are its files'); itself (when it is there, or `mustExist`) a folder and no link, and, its links
 * followed, still under `root`.
 */
export const resolveFolder = (root: string, path: unknown, { mustExist = true } = {}): string => {
  const parts = checkPath(path);
  const base = resolve(root);
  for (let depth = 1; depth < parts.length; depth++) {
    const on = join(base, ...parts.slice(0, depth));
    const way = lstatSync(on, { throwIfNoEntry: false });
    if (way === undefined) break;
    if (way.isSymbolicLink() || !way.isDirectory()) throw new Refused(`${String(path)}: ${parts.slice(0, depth).join("/")} is a link or a file, not a folder.`);
    if (isProject(on)) throw new Refused(`${String(path)}: inside the project ${parts.slice(0, depth).join("/")} — a project's folders are its files'.`);
  }
  const absolute = join(base, ...parts);
  const found = lstatSync(absolute, { throwIfNoEntry: false });
  if (found === undefined) {
    if (mustExist) throw new Refused(`${String(path)}: not in the local folder.`, 404);
    return absolute;
  }
  if (found.isSymbolicLink() || !found.isDirectory()) throw new Refused(`${String(path)}: not a folder (a link, or a file).`);
  if (!inside(realpathSync(base), realpathSync(absolute))) throw new Refused(`${String(path)}: leads out of the local folder.`);
  return absolute;
};

/** A project's folder: {@link resolveFolder}, and a project (404 when it isn't). */
export const resolveProjectFolder = (root: string, path: unknown): string => {
  const folder = resolveFolder(root, path);
  if (!isProject(folder)) throw new Refused(`${String(path)}: not a project — it has no ${META_FILE}.`, 404);
  return folder;
};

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

/** A project's `project.json` as an object (`{}` when unreadable or not a JSON object). */
const metaOf = (folder: string): Record<string, unknown> => {
  const file = metaFileOf(folder);
  if (!isPlainFile(file) || statSync(file).size > MAX_FILE_BYTES) return {};
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/**
 * **A project's own folder guard**: `path` (a folder of the project in `folder`) as an absolute path — inside the
 * project, every part on the way that is there a folder and no link, never through a link out of it.
 */
const resolveOwnFolder = (folder: string, path: unknown): string => {
  const parts = checkProjectFolderPath(path);
  const absolute = join(folder, ...parts);
  if (!inside(folder, absolute)) throw new Refused(`${String(path)}: leaves the project's folder.`);
  for (let at = 1; at <= parts.length; at++) {
    const stat = lstatSync(join(folder, ...parts.slice(0, at)), { throwIfNoEntry: false });
    if (stat === undefined) break;
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Refused(`${parts.slice(0, at).join("/")}: is not a folder of the project's (a file, or a link).`);
  }
  return absolute;
};

/**
 * A project's files, as paths: every file of a type it holds, at any depth up to `MAX_FILE_DEPTH`, in path order —
 * never through a link, never a hidden one or `node_modules`, never its `project.json`; {@link MAX_FILES} at most.
 */
export const filesOf = (folder: string): string[] => {
  const files: string[] = [];
  const walk = (parts: string[]) => {
    if (parts.length > MAX_FILE_DEPTH) return;
    const entries = readdirSync(join(folder, ...parts), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= MAX_FILES) return;
      if (!FILE_SEGMENT.test(entry.name) || SKIPPED_NAMES.has(entry.name) || entry.isSymbolicLink()) continue;
      const path = [...parts, entry.name];
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && FILE_TYPE.test(entry.name) && !META_FILES.includes(path.join("/"))) files.push(path.join("/"));
    }
  };
  walk([]);
  return files.sort((a, b) => a.localeCompare(b));
};

/**
 * A project's empty folders, as paths: each folder in it that holds no file of a type it holds and no other folder —
 * the deepest of each line (`projectFiles.ts`' `emptyFolders`, what every place keeps) — walked as {@link filesOf}
 * walks, in path order.
 */
export const emptyFoldersOf = (folder: string): string[] => {
  const empty: string[] = [];
  /**
   * Walks `parts`: does it hold a file of the project's, or a folder? One that holds neither is one of the deepest
   * empty ones (a folder holding only empty folders isn't, but each of those is).
   */
  const walk = (parts: string[]): boolean => {
    let holds = false;
    for (const entry of readdirSync(join(folder, ...parts), { withFileTypes: true })) {
      if (!FILE_SEGMENT.test(entry.name) || SKIPPED_NAMES.has(entry.name) || entry.isSymbolicLink()) continue;
      const path = [...parts, entry.name];
      if (entry.isDirectory()) {
        holds = true;
        if (path.length <= MAX_FILE_DEPTH && !walk(path)) empty.push(path.join("/"));
      } else if (entry.isFile() && FILE_TYPE.test(entry.name) && !META_FILES.includes(path.join("/"))) holds = true;
    }
    return holds;
  };
  walk([]);
  return empty.sort((a, b) => a.localeCompare(b));
};

/** A project as the tree lists it: its files' paths, and its empty folders when it has any. */
const summaryOf = (path: string, folder: string): ProjectSummary => {
  const folders = emptyFoldersOf(folder);
  return { path, meta: metaOf(folder), files: filesOf(folder), ...(folders.length > 0 ? { folders } : {}) };
};

/**
 * **The tree** under `root` (or under its folder `under`): every folder that is no project and every project, by
 * path, at any depth up to {@link MAX_DEPTH} — never through a link, never into a hidden folder or `node_modules`,
 * never into a project (its folders are its files').
 */
export const treeOf = (root: string, under = ""): TreeSummary => {
  const folders: string[] = [];
  const projects: ProjectSummary[] = [];
  const walk = (parts: string[]) => {
    const entries = readdirSync(join(root, ...parts), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || !NAME.test(entry.name) || SKIPPED_NAMES.has(entry.name)) continue;
      const path = [...parts, entry.name];
      const folder = join(root, ...path);
      if (isProject(folder)) projects.push(summaryOf(path.join("/"), folder));
      else {
        folders.push(path.join("/"));
        if (path.length < MAX_DEPTH) walk(path);
      }
    }
  };
  walk(under === "" ? [] : under.split("/"));
  return { folders: folders.sort((a, b) => a.localeCompare(b)), projects: projects.sort((a, b) => a.path.localeCompare(b.path)) };
};

/** Every project in the local folder (`treeOf`'s projects). */
export const listProjects = (root: string): ProjectSummary[] => treeOf(root).projects;

/** A project's files with their text (a file over {@link MAX_FILE_BYTES} left out), and its `project.json`. */
export const readProject = (root: string, path: unknown): { path: string; meta: Record<string, unknown>; files: Record<string, string>; folders?: string[] } => {
  const folder = resolveProjectFolder(root, path);
  const files: Record<string, string> = {};
  for (const file of filesOf(folder)) {
    const absolute = join(folder, ...file.split("/"));
    if (statSync(absolute).size <= MAX_FILE_BYTES) files[file] = readFileSync(absolute, "utf8");
  }
  const folders = emptyFoldersOf(folder);
  return { path: path as string, meta: metaOf(folder), files, ...(folders.length > 0 ? { folders } : {}) };
};

/** The folders between `absolute`'s and `folder` (excluded) that are empty now, removed — the deepest first. */
const pruneEmpty = (folder: string, absolute: string) => {
  for (let dir = dirname(absolute); dir !== folder && inside(folder, dir); dir = dirname(dir)) {
    if (readdirSync(dir).length > 0) return;
    rmdirSync(dir);
  }
};

/** Every file under `folder` (no link followed), absolute: what a move tells the watcher about. */
const everyFile = (folder: string): string[] => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (files.length >= MAX_NOTED) return;
      const absolute = join(dir, entry.name);
      if (entry.isDirectory() && !entry.isSymbolicLink()) walk(absolute);
      else if (entry.isFile()) files.push(absolute);
    }
  };
  walk(folder);
  return files;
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

/** A list of a project's folders (absent: none), or a `Refused`. */
const foldersFrom = (value: unknown): string[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((folder) => typeof folder === "string")) throw new Refused("A project's folders are a list of paths.");
  return value as string[];
};

/** A string → string map, or `undefined`. */
const filesFrom = (value: unknown): Record<string, string> | undefined => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  return Object.values(value).every((text) => typeof text === "string") ? (value as Record<string, string>) : undefined;
};

/** A `project.json`'s object, or a `Refused`. */
const metaFrom = (value: unknown): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Refused("A project's description (project.json) is a JSON object.");
  return value as Record<string, unknown>;
};

/** `project.json`'s text: two-space JSON and a final line break (`projectMeta.ts`' `metaText`). */
const metaText = (meta: Record<string, unknown>): string => `${JSON.stringify(meta, null, 2)}\n`;

/**
 * **The handler** — one request in, one response out, the files under `root` written on the way. The plugin puts it
 * behind the dev server's middleware; the tests call it as it is, and behind `node:http`.
 */
export const createStorageHandler = ({ root, writes }: StorageOptions) => {
  const base = resolve(root);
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
  /** A project's files and description deleted (only those), its folder when nothing else is left: what stayed. */
  const removeProject = (folder: string): { files: string[]; left: string[] } => {
    const files = filesOf(folder);
    for (const path of files) {
      const absolute = join(folder, ...path.split("/"));
      remove(absolute);
      pruneEmpty(folder, absolute);
    }
    for (const name of META_FILES) if (isPlainFile(join(folder, name))) remove(join(folder, name));
    const left = readdirSync(folder);
    if (left.length === 0) rmdirSync(folder);
    return { files, left };
  };
  /** A folder made (and the ones on the way), noted so the watcher doesn't send it back. */
  const makeFolder = (absolute: string) => {
    if (existsSync(absolute)) return;
    writes?.record(absolute, FOLDER_MADE);
    mkdirSync(absolute, { recursive: true });
  };
  /** Nothing may be at `path` yet: a 409 to send when something is. */
  const taken = (path: string, absolute: string): StorageResponse | undefined =>
    lstatSync(absolute, { throwIfNoEntry: false }) === undefined ? undefined : json(409, { error: `${path} is already in the local folder.`, exists: path });

  const routes = (request: StorageRequest, payload: Record<string, unknown>): StorageResponse => {
    const route = request.url.split("?")[0];
    const one = /^\/projects\/(.+)$/.exec(route);
    // Left as sent when it doesn't decode: the path's own check refuses it.
    const id = one === null ? undefined : uriDecoded(one[1]);

    if (request.method === "GET" && route === "/tree") return json(200, { dir: root, ...treeOf(root) });
    if (request.method === "GET" && id !== undefined) return json(200, readProject(root, id));

    if (request.method === "POST" && route === "/projects") {
      const path = checkPath(payload.path).join("/");
      const meta = metaFrom(payload.meta);
      const files = filesFrom(payload.files);
      if (files === undefined) throw new Refused("A project's files are { <path>: <text> }.");
      const folders = foldersFrom(payload.folders);
      // Every path checked before anything is made.
      const parts = Object.keys(files).map((file) => [file, checkFilePath(file)] as const);
      const folderParts = folders.map(checkProjectFolderPath);
      const folder = resolveFolder(root, path, { mustExist: false });
      const conflict = taken(path, folder);
      if (conflict !== undefined) return conflict;
      mkdirSync(folder, { recursive: true });
      write(join(folder, META_FILE), metaText(meta));
      for (const [file, segments] of parts) write(join(folder, ...segments), files[file]);
      for (const segments of folderParts) makeFolder(join(folder, ...segments));
      return json(201, { created: path });
    }

    if (request.method === "PUT" && route === "/meta") {
      const folder = resolveProjectFolder(root, payload.path);
      const file = metaFileOf(folder);
      if (lstatSync(file, { throwIfNoEntry: false })?.isFile() === false) throw new Refused(`${String(payload.path)}: its description is not a plain file.`);
      write(file, metaText(metaFrom(payload.meta)));
      return json(200, { written: payload.path });
    }

    if (request.method === "POST" && route === "/folders") {
      const path = checkPath(payload.path).join("/");
      const folder = resolveFolder(root, path, { mustExist: false });
      const conflict = taken(path, folder);
      if (conflict !== undefined) return conflict;
      mkdirSync(folder, { recursive: true });
      return json(201, { created: path });
    }

    if (request.method === "POST" && route === "/moves") {
      const fromPath = checkPath(payload.from).join("/");
      const from = resolveFolder(root, fromPath);
      const to = checkPath(payload.to).join("/");
      if (isWithin(to, fromPath)) throw new Refused(`${to}: a folder can't move into itself.`);
      const target = resolveFolder(root, to, { mustExist: false });
      const conflict = taken(to, target);
      if (conflict !== undefined) return conflict;
      // What it holds moves with it: it must stay within the depth.
      const deepest = Math.max(0, ...treeOf(root, fromPath).folders.concat(treeOf(root, fromPath).projects.map((project) => project.path)).map((path) => path.split("/").length - fromPath.split("/").length));
      if (to.split("/").length + deepest > MAX_DEPTH) throw new Refused(`${to}: what it holds would be more than ${MAX_DEPTH} folders deep.`);
      mkdirSync(dirname(target), { recursive: true });
      // Every file noted gone from one place and come in the other, so the watcher doesn't send the move back.
      for (const absolute of everyFile(from)) {
        const moved = join(target, relative(from, absolute));
        writes?.record(absolute, null);
        try {
          writes?.record(moved, readFileSync(absolute, "utf8"));
        } catch {
          // Unreadable: its change comes back, harmlessly.
        }
      }
      renameSync(from, target);
      return json(200, { moved: fromPath, to });
    }

    if (request.method === "DELETE" && route === "/entries") {
      const path = checkPath(payload.path).join("/");
      const folder = resolveFolder(root, path);
      if (isProject(folder)) {
        const { files, left } = removeProject(folder);
        return json(200, { deleted: path, files, left });
      }
      // A folder: each project in it, then its folders left empty, the deepest first. Anything else stays.
      const files: string[] = [];
      for (const project of treeOf(root, path).projects) {
        const own = removeProject(join(base, ...project.path.split("/")));
        files.push(...own.files.map((file) => `${project.path}/${file}`));
      }
      for (const inner of treeOf(root, path).folders.sort((a, b) => b.split("/").length - a.split("/").length)) {
        const dir = join(base, ...inner.split("/"));
        if (readdirSync(dir).length === 0) rmdirSync(dir);
      }
      const left = readdirSync(folder);
      if (left.length === 0) rmdirSync(folder);
      return json(200, { deleted: path, files, left });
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
      // The folders they leave empty stay, as a file system's do: the project's folders are its own to keep or remove.
      for (const { absolute } of found) remove(absolute);
      return json(200, { deleted: found.map(({ path }) => path) });
    }

    if (request.method === "PUT" && route === "/project-folders") {
      const folder = resolveProjectFolder(root, payload.project);
      const wanted = foldersFrom(payload.folders);
      // Every path checked before anything is made.
      const made = wanted.map((path) => [path, resolveOwnFolder(folder, path)] as const);
      for (const [, absolute] of made) makeFolder(absolute);
      // Kept: the listed ones and every folder on the way to them; any other empty one goes, the deepest first.
      const kept = new Set(wanted.flatMap((path) => path.split("/").map((_, at, parts) => parts.slice(0, at + 1).join("/"))));
      const removed: string[] = [];
      const sweep = (parts: string[]) => {
        for (const entry of readdirSync(join(folder, ...parts), { withFileTypes: true })) {
          if (!entry.isDirectory() || entry.isSymbolicLink() || !FILE_SEGMENT.test(entry.name) || SKIPPED_NAMES.has(entry.name)) continue;
          const path = [...parts, entry.name];
          if (path.length <= MAX_FILE_DEPTH) sweep(path);
          const absolute = join(folder, ...path);
          if (!kept.has(path.join("/")) && readdirSync(absolute).length === 0) {
            writes?.record(absolute, null);
            rmdirSync(absolute);
            removed.push(path.join("/"));
          }
        }
      };
      sweep([]);
      return json(200, { made: wanted, removed: removed.sort((a, b) => a.localeCompare(b)) });
    }

    return json(404, {
      error: `No ${request.method} ${route} here — GET /tree; GET /projects/:path; POST /projects, /folders, /moves; PUT /meta, /files, /project-folders; DELETE /entries, /files.`,
    });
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
 * What the page is told of a change on disk: the project's (its path, its files changed), or, `project` `null`, of
 * the tree's (a folder made, moved or deleted; files in no project now, their project moved or deleted, or one made)
 * — the page reads the tree again.
 */
export type LocalChange = { project: string | null; paths: string[] };

/**
 * **The watcher's side**: a listener for the dev server's watcher (`server.watcher.on("all", …)`) that hears every
 * file and folder event under `root`, keeps those of a project's files (its types, its `project.json`; nothing hidden,
 * nothing in `node_modules`) that the handler did not make itself ({@link WriteLog}), and sends them, a project at a
 * time, {@link CHANGE_DELAY_MS} after the last one of a burst. The project is the nearest folder on the way that is
 * one now; a file in none, and a folder made or gone outside a project, is sent as the tree's (`project: null`).
 */
export function changeNotifier({ root, writes, send, delayMs = CHANGE_DELAY_MS }: { root: string; writes?: WriteLog; send: (change: LocalChange) => void; delayMs?: number }) {
  const base = resolve(root);
  /** Changed paths by project; the tree's own under `null`. */
  const pending = new Map<string | null, Set<string>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    for (const [project, paths] of pending) send({ project, paths: [...paths].sort() });
    pending.clear();
  };
  /** The nearest folder on the way to `parts` (excluded) that is a project now: how many parts it is, or 0. */
  const projectDepth = (parts: string[]): number => {
    for (let at = 1; at < parts.length && at <= MAX_DEPTH; at++) {
      if (!NAME.test(parts[at - 1])) return 0;
      if (isProject(join(base, ...parts.slice(0, at)))) return at;
    }
    return 0;
  };
  const note = (project: string | null, path: string) => {
    const paths = pending.get(project) ?? new Set<string>();
    paths.add(path);
    pending.set(project, paths);
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  };
  return (event: string, file: string) => {
    const absolute = resolve(file);
    if (!inside(base, absolute) || absolute === base) return;
    const all = relative(base, absolute).split(sep);
    if (all.some((part) => !FILE_SEGMENT.test(part) || SKIPPED_NAMES.has(part))) return;
    if (event === "addDir" || event === "unlinkDir") {
      // A folder of the tree's: the tree changed. One of a project's own (made or gone by someone else): the project.
      const at = projectDepth(all);
      if (at === 0) {
        if (!isProject(absolute)) note(null, all.join("/"));
      } else if (writes?.isEcho(absolute) !== true) note(all.slice(0, at).join("/"), all.slice(at).join("/"));
      return;
    }
    if (event !== "add" && event !== "change" && event !== "unlink") return;
    // A file of the folder's own, not in a folder: never a project's.
    if (all.length < 2 || !FILE_TYPE.test(all.at(-1) ?? "")) return;
    if (writes?.isEcho(absolute) === true) return;
    const at = projectDepth(all);
    if (at === 0) note(null, all.join("/"));
    else note(all.slice(0, at).join("/"), all.slice(at).join("/"));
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
        logger.info(`local folder: changed on disk — ${change.project ?? "the tree"}: ${change.paths.join(", ")}`, { timestamp: true });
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
