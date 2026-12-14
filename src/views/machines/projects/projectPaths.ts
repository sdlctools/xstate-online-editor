/**
 * **The projects' tree, as paths** — one model for every place a project is kept (the shipped examples, My projects
 * in the browser, the Local folder on disk), so a folder or a project means the same in each and moves between them
 * as it is.
 *
 * - **A tree of folders**, by path (`team/drafts`), `/`-separated, at most {@link MAX_DEPTH} deep. Each name is a
 *   plain one ({@link NAME}: a letter or a digit, then letters, digits, `.`, `_`, `-`; 64 at most; never
 *   `node_modules`): what every file system takes, so a folder made in the browser can be made on disk.
 * - **A project is a folder holding {@link META_FILE}** (`project.json`: its title, where it came from). Never a
 *   project in a project: a project's own folders are its files' (`lib/`). Its id is its path
 *   (`team/drafts/starter`), and so is its address (`/projects/team/drafts/starter/main.ts`): {@link addressOf}
 *   tells the project from the file by the projects there are.
 * - **A project's files**, by path relative to it ({@link filePathProblem}): the types a project holds
 *   ({@link FILE_TYPE}), nothing hidden.
 *
 * Pure: no DOM, no Node. The app imports it, and so does the Local folder's storage on the dev server
 * (`plugins/localProjectsStorage.ts`), so the browser and the disk judge a name the same way.
 */

/** A folder's (or a project's folder's) name. */
export const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
/** Folders never made, listed nor written into. */
export const SKIPPED_NAMES: ReadonlySet<string> = new Set(["node_modules"]);
/** A project is at most this many folders deep, its own counted (`team/drafts/starter`: 3). */
export const MAX_DEPTH = 8;

/** A project's description, and the mark of a project: a folder holding it is one. */
export const META_FILE = "project.json";
/**
 * Its name before the studio was renamed (agentic-state → xstate-online-editor): a folder holding it is a project too
 * (on disk), its title read and changed there; never made anew.
 */
export const LEGACY_META_FILE = "agentic-state.json";
export const META_FILES: readonly string[] = [META_FILE, LEGACY_META_FILE];

/** A part of a file's path in a project: letters, digits, `.`, `_`, `-`, not starting with `.` (nothing hidden). */
export const FILE_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/;
/** The files a project holds, wherever it is kept. */
export const FILE_TYPE = /\.(?:ts|tsx|mts|js|mjs|json|md)$/;

/** A path's names: trimmed, empty ones dropped (`" team / drafts/"` → `["team", "drafts"]`; the top, `[]`). */
export const segmentsOf = (path: string | undefined): string[] =>
  (path ?? "")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment !== "");

/** A path written the one way (`" team / drafts/"` → `"team/drafts"`; the top, `""`). */
export const normalPath = (path: string | undefined): string => segmentsOf(path).join("/");

/** The folder a path is in (`team/drafts/starter` → `team/drafts`; `starter` → `""`, the top). */
export const parentPath = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** A path's last name (`team/drafts/starter` → `starter`). */
export const lastSegment = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** `name` in `folder` (`""`: the top). */
export const joinPath = (folder: string, name: string): string => (folder === "" ? name : `${folder}/${name}`);

/** Is `path` `ancestor` itself or somewhere under it? */
export const isWithin = (path: string, ancestor: string): boolean => path === ancestor || path.startsWith(`${ancestor}/`);

/** Why a path can't be a folder's or a project's: worded by the screen (`machines.projects.folder.<reason>`). */
export type PathProblem = "empty" | "invalid" | "tooDeep";

/**
 * What is wrong with `path` as a folder's or a project's (`null`: nothing). As written: no part trimmed away, no
 * empty part. `""` is the top, a place but no folder: `empty`.
 */
export function pathProblem(path: string): PathProblem | null {
  if (path === "") return "empty";
  const parts = path.split("/");
  if (parts.some((part) => !NAME.test(part) || SKIPPED_NAMES.has(part))) return "invalid";
  return parts.length > MAX_DEPTH ? "tooDeep" : null;
}

/** Why a path can't be a project's file: the storage's words for it (the screen has its own, `fileNameProblem`). */
export type FilePathProblem = "empty" | "outside" | "invalid" | "type" | "reserved";

/**
 * What is wrong with `path` as a file of a project (`null`: nothing): empty; leaving the project (absolute, a drive,
 * a backslash, NUL, `..`, `.`, an empty part); a part that is not a plain name or is hidden or `node_modules`; not a
 * type a project holds ({@link FILE_TYPE}); the project's own description.
 */
export function filePathProblem(path: string): FilePathProblem | null {
  if (path.trim() === "") return "empty";
  if (path.includes("\0") || path.includes("\\") || path.startsWith("/") || /^[A-Za-z]:/.test(path)) return "outside";
  const parts = path.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return "outside";
  if (parts.some((part) => !FILE_SEGMENT.test(part) || SKIPPED_NAMES.has(part))) return "invalid";
  if (!FILE_TYPE.test(parts[parts.length - 1])) return "type";
  return META_FILES.includes(path) ? "reserved" : null;
}

/** Why a path can't be a project's own folder: empty, leaving the project, or a part that is no plain name. */
export type ProjectFolderProblem = "empty" | "outside" | "invalid";

/**
 * What is wrong with `path` as a folder of a project (`null`: nothing) — as a file's folders are judged
 * ({@link filePathProblem}), without a type: empty; leaving the project; a part that is not a plain name, hidden or
 * `node_modules`.
 */
export function projectFolderProblem(path: string): ProjectFolderProblem | null {
  if (path.trim() === "") return "empty";
  if (path.includes("\0") || path.includes("\\") || path.startsWith("/") || /^[A-Za-z]:/.test(path)) return "outside";
  const parts = path.split("/");
  if (parts.some((part) => part === "" || part === "." || part === "..")) return "outside";
  return parts.some((part) => !FILE_SEGMENT.test(part) || SKIPPED_NAMES.has(part)) ? "invalid" : null;
}

/**
 * **Which project an address names, and which file of it**: `rest` is the address after the place
 * (`team/drafts/starter/lib/a.ts`); the project is the one of `projects` the address starts with (never a project in
 * a project: at most one). `undefined` when none does.
 */
export function addressOf(projects: Iterable<string>, rest: string): { project: string; file: string | undefined } | undefined {
  for (const project of projects) {
    if (rest === project) return { project, file: undefined };
    if (rest.startsWith(`${project}/`)) {
      const file = rest.slice(project.length + 1);
      return { project, file: file === "" ? undefined : file };
    }
  }
  return undefined;
}

/** A name made of words (`Starter (yours)` → `starter-yours`): lower-case letters, digits and dashes; `project` when nothing is left. */
export const slugOf = (text: string): string =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "") || "project";

/**
 * The first free path for `name` in `folder`: `<folder>/<name>`, else `<name>-2`, `<name>-3` … — the first that
 * `taken` says no to (nothing there, neither a folder nor a project).
 */
export function freePath(folder: string, name: string, taken: (path: string) => boolean): string {
  for (let n = 1; ; n++) {
    const path = joinPath(folder, n === 1 ? name : `${name}-${n}`);
    if (!taken(path)) return path;
  }
}

/** What a tree holds: its folders (empty ones too) and its projects, by path. */
export type TreePaths = { folders: Iterable<string>; projects: Iterable<string> };

/** Why something can't move to a path: worded by the screen (`machines.projects.moveProblem.<reason>`). */
export type MoveProblem = "same" | "exists" | "intoItself" | "intoProject" | PathProblem;

/**
 * What is wrong with moving the folder or project at `from` to `to` in `tree` (`null`: nothing): `to` a path it can
 * be; not where it is; nothing there already; not into itself; not into a project (a project's folders are its
 * files').
 */
export function moveProblem(from: string, to: string, tree: TreePaths): MoveProblem | null {
  const problem = pathProblem(to);
  if (problem !== null) return problem;
  if (to === from) return "same";
  if (isWithin(to, from)) return "intoItself";
  const projects = [...tree.projects];
  if (projects.some((project) => to !== project && isWithin(to, project))) return "intoProject";
  const folders = [...tree.folders];
  if (projects.includes(to) || folders.includes(to)) return "exists";
  // What it holds moves with it, and must stay within the depth too.
  const deepest = Math.max(0, ...[...projects, ...folders].filter((path) => isWithin(path, from)).map((path) => path.split("/").length - from.split("/").length));
  return to.split("/").length + deepest > MAX_DEPTH ? "tooDeep" : null;
}
