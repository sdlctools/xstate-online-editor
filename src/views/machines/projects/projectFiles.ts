/**
 * **A project's files, as data**: the entry's name, what a file may be called, and the edits a clone takes (a file
 * added, renamed or deleted, every change reverted). Pure, and free of the compiler, so the shell's sidebar can read
 * it without pulling sucrase into its chunk; the loader (`loader.ts`) runs the files.
 */
import { FILE_SEGMENT, META_FILES, SKIPPED_NAMES } from "./projectPaths";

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

/** A project's own description (`project.json`, and its name before the rename): never one of its files (`projectPaths.ts`). */
export { LEGACY_META_FILE, META_FILE } from "./projectPaths";

/** Why a name can't be a file's: worded by the screen (`machines.projects.fileName.<reason>`). */
export type FileNameProblem = "empty" | "invalid" | "extension" | "reserved" | "taken";


/**
 * What is wrong with `name` as a new path among `files` (`null`: nothing): empty; not a relative path of plain
 * segments (`lib/utils.ts`, no `..`, no leading `/`, no spaces, nothing hidden, never `node_modules`: what every place
 * takes, `projectPaths.ts`); not ending in a file type the loader runs; the project's `project.json` (or its old
 * name); or another file's. `current` is the file being renamed, which may keep its name.
 */
export function fileNameProblem(name: string, files: ProjectFiles, current?: string): FileNameProblem | null {
  const path = name.trim();
  if (path === "") return "empty";
  const segments = path.split("/");
  if (segments.some((segment) => !FILE_SEGMENT.test(segment) || SKIPPED_NAMES.has(segment))) return "invalid";
  const file = segments[segments.length - 1];
  if (!PROJECT_FILE_EXTENSIONS.some((ext) => file.endsWith(ext) && file.length > ext.length)) return "extension";
  if (META_FILES.includes(path)) return "reserved";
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

// ─── A project's own folders ─────────────────────────────────────────────────────────────────────────────────────
// A project's folders are real folders, as on disk: made by a file in them (`lib/utils.ts` makes `lib`) or on their
// own, and kept when emptied, until deleted. Stored, each place keeps only what its files don't say: **its empty
// folders**, the deepest of each line (`lib/guards`, not `lib` too) — `ProjectData.folders`.

/** Every folder on the way to `path` (`lib/guards/auth.ts` → `lib`, `lib/guards`), the nearest last. */
const foldersTo = (path: string): string[] => {
  const parts = path.split("/");
  return parts.slice(0, -1).map((_, at) => parts.slice(0, at + 1).join("/"));
};

/**
 * **A project's folders, all of them**: those its files are in, those it keeps (`kept`: its empty ones, or any), and
 * every folder on the way to each — in path order.
 */
export function projectFolders(files: Iterable<string>, kept: Iterable<string> = []): string[] {
  const folders = new Set<string>();
  for (const file of files) for (const folder of foldersTo(file)) folders.add(folder);
  for (const folder of kept) for (const at of [...foldersTo(folder), folder]) if (at !== "") folders.add(at);
  return [...folders].sort((a, b) => a.localeCompare(b));
}

/**
 * **What a place keeps of a project's folders**: those of `folders` (with the ones on their way) that hold no file
 * and no other folder — what its files can't say; in path order.
 */
export function emptyFolders(files: Iterable<string>, folders: Iterable<string>): string[] {
  const paths = [...files];
  const all = projectFolders([], folders);
  const holds = (folder: string, path: string) => path.startsWith(`${folder}/`);
  return all.filter((folder) => !paths.some((file) => holds(folder, file)) && !all.some((other) => holds(folder, other)));
}

/** Do two lists of a project's kept folders differ? */
export const foldersDiffer = (a: readonly string[] = [], b: readonly string[] = []): boolean => a.length !== b.length || a.some((folder, at) => folder !== b[at]);

/** The files outside `folder` (and so not in it, at any depth). */
export const withoutFolder = (files: ProjectFiles, folder: string): Record<string, string> =>
  Object.fromEntries(Object.entries(files).filter(([path]) => !path.startsWith(`${folder}/`)));

/** `path` with the folder `from` renamed `to` (`lib/a.ts`, `lib` → `src`: `src/a.ts`); a path outside it as it is. */
export const renamedIn = (path: string, from: string, to: string): string =>
  path === from ? to : path.startsWith(`${from}/`) ? `${to}${path.slice(from.length)}` : path;

/** The files with their folder `from` renamed `to`: everything in it, at any depth, goes with it. */
export const withFolderRenamed = (files: ProjectFiles, from: string, to: string): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([path, text]) => [renamedIn(path, from, to), text]));

/** Why a name can't be a new folder's in a project: worded by the screen (`machines.projects.folderName.<reason>`). */
export type FolderNameProblem = "empty" | "invalid" | "taken";

/** What is wrong with `path` as a new folder of a project with `files` and `folders` (`null`: nothing). */
export function folderNameProblem(path: string, files: ProjectFiles, folders: readonly string[]): FolderNameProblem | null {
  if (path === "") return "empty";
  if (path.split("/").some((segment) => !FILE_SEGMENT.test(segment) || SKIPPED_NAMES.has(segment))) return "invalid";
  if (folders.includes(path) || Object.hasOwn(files, path) || META_FILES.includes(path)) return "taken";
  // A file on the way (`main.ts/x`): no folder can be in a file.
  if (foldersTo(path).some((folder) => Object.hasOwn(files, folder))) return "invalid";
  return null;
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

