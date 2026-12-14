/**
 * **A project's files, as data**: the entry's name, what a file may be called, and the edits a clone takes (a file
 * added, renamed or deleted, every change reverted). Pure, and free of the compiler, so the shell's sidebar can read
 * it without pulling sucrase into its chunk; the loader (`loader.ts`) runs the files.
 */

/**
 * Which kind a project is: a shipped example (`/examples/…`), the reader's own in the browser (`/projects/…`), or one
 * of the Local folder on disk (`/local/…`, under `yarn local`).
 */
export type ProjectKind = "example" | "mine" | "local";

/** Each kind's first segment of the address (`projectNav.ts`), also its projects' folder among Monaco's models (`editorSetup.ts`). */
export const KIND_SEGMENT: Readonly<Record<ProjectKind, string>> = { example: "examples", mine: "projects", local: "local" };

/** A project's files: its path → its text. Paths are relative to the project's folder, `/`-separated (`lib/utils.ts`). */
export type ProjectFiles = Readonly<Record<string, string>>;

/** The file a project runs: it exports the machine (`export const machine`) and may export `payloads`. */
export const ENTRY_FILE = "main.ts";

/** The files a project may hold: code the loader runs, and JSON it parses. */
export const SOURCE_EXTENSIONS = [".ts", ".mts", ".js", ".mjs"] as const;
export const PROJECT_FILE_EXTENSIONS = [...SOURCE_EXTENSIONS, ".json"] as const;

/** A project's own description on disk (`project.json`): never one of its files. */
export const META_FILE = "project.json";
/** Its name before the rename, still read in a Local folder (`plugins/localProjectsStorage.ts`): never a file either. */
export const LEGACY_META_FILE = "agentic-state.json";

/** Why a name can't be a file's: worded by the screen (`machines.projects.fileName.<reason>`). */
export type FileNameProblem = "empty" | "invalid" | "extension" | "reserved" | "taken";

/** A path segment as a file system takes it everywhere: letters, digits, `.`, `_`, `-`, and not `.` or `..` alone. */
const SEGMENT = /^[A-Za-z0-9_.-]+$/;

/**
 * What is wrong with `name` as a new path among `files` (`null`: nothing): empty; not a relative path of plain
 * segments (`lib/utils.ts`, no `..`, no leading `/`, no spaces); not ending in a file type a project holds; the
 * project's `project.json` (or its old name); or another file's. `current` is the file being renamed, which may keep its name.
 */
export function fileNameProblem(name: string, files: ProjectFiles, current?: string): FileNameProblem | null {
  const path = name.trim();
  if (path === "") return "empty";
  const segments = path.split("/");
  if (segments.some((segment) => !SEGMENT.test(segment) || segment === "." || segment === "..")) return "invalid";
  const file = segments[segments.length - 1];
  if (!PROJECT_FILE_EXTENSIONS.some((ext) => file.endsWith(ext) && file.length > ext.length)) return "extension";
  if (path === META_FILE || path === LEGACY_META_FILE) return "reserved";
  if (path !== current && Object.hasOwn(files, path)) return "taken";
  return null;
}

/** The type a new file is when its name gives none. */
export const DEFAULT_EXTENSION = ".ts";

/**
 * A new file's name as it will be made: trimmed, and given {@link DEFAULT_EXTENSION} when its last segment has no `.`
 * at all (`api` → `api.ts`, `lib/utils` → `lib/utils.ts`). A name with a type of its own, a wrong one included, is
 * left for {@link fileNameProblem} to judge; an empty one, or one ending in `/`, stays as it is.
 */
export function withDefaultExtension(name: string): string {
  const path = name.trim();
  const file = path.slice(path.lastIndexOf("/") + 1);
  return file === "" || file.includes(".") ? path : `${path}${DEFAULT_EXTENSION}`;
}

/** The files with `path` added, empty. */
export const withFile = (files: ProjectFiles, path: string, text = ""): Record<string, string> => ({ ...files, [path]: text });

/** The files with `from` renamed `to`, its text kept. The entry keeps its name: renaming it changes nothing. */
export function withRenamed(files: ProjectFiles, from: string, to: string): Record<string, string> {
  if (from === ENTRY_FILE || from === to || !Object.hasOwn(files, from)) return { ...files };
  const out: Record<string, string> = {};
  for (const [path, text] of Object.entries(files)) out[path === from ? to : path] = text;
  return out;
}

/** The files without `path`. The entry stays: deleting it changes nothing. */
export function without(files: ProjectFiles, path: string): Record<string, string> {
  if (path === ENTRY_FILE) return { ...files };
  const { [path]: _gone, ...rest } = files;
  return rest;
}

/** Do the two sets of files differ (a file's text, or a file added or gone)? */
export function filesDiffer(a: ProjectFiles, b: ProjectFiles): boolean {
  const keys = Object.keys(a);
  return keys.length !== Object.keys(b).length || keys.some((path) => !Object.hasOwn(b, path) || a[path] !== b[path]);
}

/** The entry first, then every other path in order. */
export const orderedPaths = (paths: Iterable<string>): string[] =>
  [...paths].sort((a, b) => (a === ENTRY_FILE ? -1 : b === ENTRY_FILE ? 1 : a.localeCompare(b)));

/**
 * **A clone's title**: `named(1)` ("Starter (yours)"), else `named(2)` ("Starter (yours 2)") and on, the first that no
 * title in `taken` has. `named` is the screen's wording, in the reader's language.
 */
export function cloneTitle(taken: Iterable<string>, named: (n: number) => string): string {
  const titles = new Set(taken);
  for (let n = 1; ; n++) {
    const title = named(n);
    if (!titles.has(title)) return title;
  }
}

/**
 * **Folders of projects** (any depth): a project of My projects carries its folder as a path (`team/drafts`, `""` at
 * the top), one of the Local folder is at a path on disk, its id (`team/drafts/starter`). Either way the sidebar
 * draws the folders on the way to it.
 */
export const MAX_FOLDER_DEPTH = 8;

/** Why a folder path can't be one: worded by the screen (`machines.projects.folder.<reason>`). */
export type FolderPathProblem = "invalid" | "tooDeep";

/** A Local folder's folder name, as the dev server takes it (`plugins/localProjectsStorage.ts`'s `PROJECT_ID`). */
const DISK_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

/** A folder path's segments: trimmed, `/`-separated, empty ones dropped (`" team / drafts/"` → `["team", "drafts"]`). */
export const folderSegments = (path: string | undefined): string[] =>
  (path ?? "")
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment !== "");

/** A folder path written the one way (`" team / drafts/"` → `"team/drafts"`; the top level, `""`). */
export const normalFolder = (path: string | undefined): string => folderSegments(path).join("/");

/**
 * What is wrong with `path` as a folder (`null`: nothing; `""` is the top level). On disk (`local`) each name is a
 * plain one (a letter or digit, then letters, digits, `.`, `_`, `-`; never `node_modules`); in the browser any words
 * but control characters, 64 at most each. At most {@link MAX_FOLDER_DEPTH} folders deep, the project's own counted on
 * disk.
 */
export function folderPathProblem(path: string, onDisk: boolean): FolderPathProblem | null {
  const segments = folderSegments(path);
  const valid = (segment: string) =>
    onDisk ? DISK_SEGMENT.test(segment) && segment !== "node_modules" : segment.length <= 64 && ![...segment].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
  if (!segments.every(valid)) return "invalid";
  return segments.length > (onDisk ? MAX_FOLDER_DEPTH - 1 : MAX_FOLDER_DEPTH) ? "tooDeep" : null;
}

/** The folder a path is in (`team/drafts/starter` → `team/drafts`; `starter` → `""`). */
export const parentFolder = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

/** A path's last name (`team/drafts/starter` → `starter`). */
export const lastSegment = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
