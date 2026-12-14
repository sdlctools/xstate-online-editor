/**
 * **Where a place's projects are kept, behind one interface** (`ProjectSpaceBackend`): the Local folder on disk
 * (`localFolderClient.ts`, through the dev server), My projects in the browser (`idbBackend.ts`, IndexedDB), and a
 * memory one (the tests', and a browser without IndexedDB). Each keeps the same tree (`projectPaths.ts`): folders
 * and projects by path, a project its `project.json` (`projectMeta.ts`) and its files — so a project moves between
 * them as it is — its own folders too: the empty ones it keeps (`folders`, `projectFiles.ts`' `emptyFolders`), which
 * its files' paths can't say. `projectSpace.ts` keeps a place's projects over one.
 *
 * Every call answers a result and none throws: `done`; `exists` (something is at that path already); `missing` (no
 * such project or folder); `refused` (not done, and why, in the storage's words: English); `down` (nothing answered:
 * the dev server stopped).
 *
 * The browser's backends keep the tree as **entries** — a folder `{ path, kind: "folder" }` or a project
 * `{ path, kind: "project", meta, files }` — and judge every change the same way here ({@link applyToEntries}), as the
 * disk's server does on disk.
 */
import { emptyFolders } from "./projectFiles";
import { isWithin, moveProblem, normalPath, parentPath, pathProblem, projectFolderProblem } from "./projectPaths";
import type { ProjectMeta } from "./projectMeta";

/** Nothing answered: the dev server is gone. */
export type Down = { kind: "down" };
/** Not done, and why (the storage's words). */
export type Refused = { kind: "refused"; message: string };

/** A project as a tree lists it: its path, its `project.json`, its files' paths, its empty folders. */
export type TreeProject = { path: string; meta: ProjectMeta; files: readonly string[]; folders?: readonly string[] };
/**
 * A project whole: its `project.json`, its files' text, and its own folders that hold nothing (`folders`: the deepest
 * of each line, `projectFiles.ts`' `emptyFolders`; absent, none).
 */
export type ProjectData = { meta: ProjectMeta; files: Readonly<Record<string, string>>; folders?: readonly string[] };

export type TreeResult = { kind: "tree"; dir?: string; folders: readonly string[]; projects: readonly TreeProject[] } | Down | Refused;
export type ReadResult = { kind: "project"; project: ProjectData } | { kind: "missing" } | Down | Refused;
export type DoneResult = { kind: "done" } | { kind: "exists" } | { kind: "missing" } | Down | Refused;

/** A place's storage. Paths are `projectPaths.ts`' (checked by the store before they come here, and again here). */
export interface ProjectSpaceBackend {
  /** Every folder that is no project (empty ones too), and every project. */
  tree(): Promise<TreeResult>;
  read(path: string): Promise<ReadResult>;
  /** A new project at `path` (the folders on the way made); `exists` when anything is there. */
  createProject(path: string, project: ProjectData): Promise<DoneResult>;
  writeMeta(path: string, meta: ProjectMeta): Promise<DoneResult>;
  /** A file of the project written, over the one there if any. */
  writeFile(path: string, file: string, text: string): Promise<DoneResult>;
  deleteFiles(path: string, files: readonly string[]): Promise<DoneResult>;
  /**
   * The project's empty folders, as `folders` says (each made, with the ones on the way); one it had that holds nothing
   * now and isn't on the way to one of them, gone. The folders its files are in are the files'.
   */
  writeFolders(path: string, folders: readonly string[]): Promise<DoneResult>;
  /** A folder (and the folders on the way); `exists` when anything is there. */
  createFolder(path: string): Promise<DoneResult>;
  /** A project or a folder, with all it holds, to `to`; `exists` when anything is there. */
  move(from: string, to: string): Promise<DoneResult>;
  /** A project, or a folder and all it holds. */
  remove(path: string): Promise<DoneResult>;
  /** Old addresses' ids and the paths they name now (My projects' from before paths, `idbBackend.ts`). */
  aliases?(): Promise<Readonly<Record<string, string>>>;
}

// ─── The browser's backends: a tree of entries ───────────────────────────────────────────────────────────────────

export type FolderEntry = { path: string; kind: "folder" };
export type ProjectEntry = { path: string; kind: "project"; meta: ProjectMeta; files: Record<string, string>; folders?: string[] };
export type Entry = FolderEntry | ProjectEntry;

/** A tree as entries by path, and the old ids that name its projects (`aliases`). */
export type EntriesState = { entries: Map<string, Entry>; aliases: Map<string, string> };

/** What a change does to the entries: written, removed — and the aliases likewise. */
export type EntriesChange = { put: Entry[]; remove: string[]; putAliases: [string, string][]; removeAliases: string[] };

/** An operation over the tree: what it answers, and what it changes (nothing when it isn't done). */
export type EntriesOperation<T> = (state: EntriesState) => { result: T; change?: Partial<EntriesChange> };

/** The tree the entries hold: their folders (and every folder on the way to a project) and their projects. */
export function treeOfEntries(entries: Iterable<Entry>): { folders: string[]; projects: TreeProject[] } {
  const folders = new Set<string>();
  const projects: TreeProject[] = [];
  for (const entry of entries) {
    if (entry.kind === "folder") folders.add(entry.path);
    else projects.push({ path: entry.path, meta: entry.meta, files: Object.keys(entry.files).sort(), ...(entry.folders !== undefined && entry.folders.length > 0 ? { folders: [...entry.folders] } : {}) });
    for (let up = parentPath(entry.path); up !== ""; up = parentPath(up)) folders.add(up);
  }
  for (const project of projects) folders.delete(project.path);
  return { folders: [...folders].sort((a, b) => a.localeCompare(b)), projects: projects.sort((a, b) => a.path.localeCompare(b.path)) };
}

const refused = (message: string): Refused => ({ kind: "refused", message });

/** The folders on the way to `path` that the entries hold no folder for yet: made, as a file system's `mkdir -p`. */
const foldersOnTheWay = (state: EntriesState, path: string): FolderEntry[] => {
  const made: FolderEntry[] = [];
  for (let up = parentPath(path); up !== ""; up = parentPath(up)) if (!state.entries.has(up)) made.push({ path: up, kind: "folder" });
  return made;
};

/** Why nothing may be made at `path` (a bad path, something there, inside a project), or `undefined`. */
const whyNotAt = (state: EntriesState, path: string): DoneResult | undefined => {
  if (pathProblem(path) !== null) return refused(`${path}: not a path of plain names.`);
  const inProject = [...state.entries.values()].some((entry) => entry.kind === "project" && entry.path !== path && isWithin(path, entry.path));
  if (inProject) return refused(`${path}: inside a project — a project's folders are its files'.`);
  return [...state.entries.keys()].some((other) => isWithin(other, path)) ? { kind: "exists" } : undefined;
};

/** A project's entry: its data copied, its empty folders as every place keeps them. */
const projectEntry = (path: string, project: ProjectData): ProjectEntry => {
  const folders = emptyFolders(Object.keys(project.files), project.folders ?? []);
  return { path, kind: "project", meta: structuredClone(project.meta), files: { ...project.files }, ...(folders.length > 0 ? { folders } : {}) };
};

const projectAt = (state: EntriesState, path: string): ProjectEntry | undefined => {
  const entry = state.entries.get(path);
  return entry?.kind === "project" ? entry : undefined;
};

/** The operations, as the browser's backends apply them. */
export const entryOperations = {
  tree: (): EntriesOperation<TreeResult> => (state) => ({ result: { kind: "tree", ...treeOfEntries(state.entries.values()) } }),
  read:
    (path: string): EntriesOperation<ReadResult> =>
    (state) => {
      const project = projectAt(state, path);
      if (project === undefined) return { result: { kind: "missing" } };
      const folders = emptyFolders(Object.keys(project.files), project.folders ?? []);
      return { result: { kind: "project", project: { meta: structuredClone(project.meta), files: { ...project.files }, ...(folders.length > 0 ? { folders } : {}) } } };
    },
  createProject:
    (path: string, project: ProjectData): EntriesOperation<DoneResult> =>
    (state) => {
      const why = whyNotAt(state, path);
      if (why !== undefined) return { result: why };
      return { result: { kind: "done" }, change: { put: [...foldersOnTheWay(state, path), projectEntry(path, project)] } };
    },
  writeMeta:
    (path: string, meta: ProjectMeta): EntriesOperation<DoneResult> =>
    (state) => {
      const project = projectAt(state, path);
      return project === undefined ? { result: { kind: "missing" } } : { result: { kind: "done" }, change: { put: [{ ...project, meta: structuredClone(meta) }] } };
    },
  writeFile:
    (path: string, file: string, text: string): EntriesOperation<DoneResult> =>
    (state) => {
      const project = projectAt(state, path);
      return project === undefined ? { result: { kind: "missing" } } : { result: { kind: "done" }, change: { put: [{ ...project, files: { ...project.files, [file]: text } }] } };
    },
  deleteFiles:
    (path: string, files: readonly string[]): EntriesOperation<DoneResult> =>
    (state) => {
      const project = projectAt(state, path);
      if (project === undefined) return { result: { kind: "missing" } };
      const missing = files.find((file) => !Object.hasOwn(project.files, file));
      if (missing !== undefined) return { result: refused(`${missing} is not in ${path}.`) };
      const rest = { ...project.files };
      for (const file of files) delete rest[file];
      return { result: { kind: "done" }, change: { put: [{ ...project, files: rest }] } };
    },
  writeFolders:
    (path: string, folders: readonly string[]): EntriesOperation<DoneResult> =>
    (state) => {
      const project = projectAt(state, path);
      if (project === undefined) return { result: { kind: "missing" } };
      const bad = folders.find((folder) => projectFolderProblem(folder) !== null);
      if (bad !== undefined) return { result: refused(`${bad}: not a folder of plain names in the project.`) };
      const { folders: _old, ...rest } = project;
      const kept = emptyFolders(Object.keys(project.files), folders);
      return { result: { kind: "done" }, change: { put: [kept.length > 0 ? { ...rest, folders: kept } : rest] } };
    },
  createFolder:
    (path: string): EntriesOperation<DoneResult> =>
    (state) => {
      const why = whyNotAt(state, path);
      return why !== undefined ? { result: why } : { result: { kind: "done" }, change: { put: [...foldersOnTheWay(state, path), { path, kind: "folder" }] } };
    },
  move:
    (from: string, to: string): EntriesOperation<DoneResult> =>
    (state) => {
      const moved = [...state.entries.values()].filter((entry) => isWithin(entry.path, from));
      const own = state.entries.get(from) ?? (moved.length > 0 ? ({ path: from, kind: "folder" } as const) : undefined);
      if (own === undefined) return { result: { kind: "missing" } };
      const { folders, projects } = treeOfEntries(state.entries.values());
      const problem = moveProblem(from, to, { folders, projects: projects.map((project) => project.path) });
      if (problem === "exists") return { result: { kind: "exists" } };
      if (problem !== null) return { result: refused(`${from} can't move to ${to}: ${problem}.`) };
      const renamed = (path: string) => `${to}${path.slice(from.length)}`;
      // A folder only on the way to its projects has no entry of its own: it gets one where it goes.
      // The folders it leaves stay, as a file system's do; the ones on the way to where it goes are made.
      const put: Entry[] = [
        ...foldersOnTheWay(state, from),
        ...foldersOnTheWay(state, to),
        ...(state.entries.has(from) ? [] : [{ path: to, kind: "folder" as const }]),
        ...moved.map((entry) => ({ ...entry, path: renamed(entry.path) })),
      ];
      const putAliases = [...state.aliases].filter(([, path]) => isWithin(path, from)).map(([id, path]) => [id, renamed(path)] as [string, string]);
      return { result: { kind: "done" }, change: { put, remove: moved.map((entry) => entry.path), putAliases } };
    },
  remove:
    (path: string): EntriesOperation<DoneResult> =>
    (state) => {
      const gone = [...state.entries.keys()].filter((other) => isWithin(other, path));
      if (gone.length === 0) return { result: { kind: "missing" } };
      const removeAliases = [...state.aliases].filter(([, target]) => isWithin(target, path)).map(([id]) => id);
      // The folder it was in stays, as a file system's does.
      const parent = parentPath(path);
      const keep: Entry[] = parent !== "" && !state.entries.has(parent) ? [{ path: parent, kind: "folder" }] : [];
      return { result: { kind: "done" }, change: { put: keep, remove: gone, removeAliases } };
    },
} as const;

/** The entries with `change` applied (the memory backend's, and the IndexedDB one's picture of what it wrote). */
export function applyToEntries(state: EntriesState, change: Partial<EntriesChange>) {
  for (const path of change.remove ?? []) state.entries.delete(path);
  for (const entry of change.put ?? []) state.entries.set(entry.path, entry);
  for (const id of change.removeAliases ?? []) state.aliases.delete(id);
  for (const [id, path] of change.putAliases ?? []) state.aliases.set(id, path);
}

/**
 * A backend over entries: `transact` runs an operation over the entries as they are and writes what it changes, at
 * once (the IndexedDB backend: in one transaction).
 */
export function entriesBackend(transact: <T>(operation: EntriesOperation<T>) => Promise<T>): ProjectSpaceBackend {
  return {
    tree: () => transact(entryOperations.tree()),
    read: (path) => transact(entryOperations.read(path)),
    createProject: (path, project) => transact(entryOperations.createProject(path, project)),
    writeMeta: (path, meta) => transact(entryOperations.writeMeta(path, meta)),
    writeFile: (path, file, text) => transact(entryOperations.writeFile(path, file, text)),
    deleteFiles: (path, files) => transact(entryOperations.deleteFiles(path, files)),
    writeFolders: (path, folders) => transact(entryOperations.writeFolders(path, folders)),
    createFolder: (path) => transact(entryOperations.createFolder(path)),
    move: (from, to) => transact(entryOperations.move(from, to)),
    remove: (path) => transact(entryOperations.remove(path)),
    aliases: () => transact((state) => ({ result: Object.fromEntries(state.aliases) })),
  };
}

/** What a memory backend starts with: projects by path (`{ meta, files }`), folders, old ids. */
export type MemoryTree = { projects?: Readonly<Record<string, ProjectData>>; folders?: readonly string[]; aliases?: Readonly<Record<string, string>> };

/** A tree kept in memory for the page's life: the tests', and the browser's when it has no IndexedDB. */
export function memorySpaceBackend(initial: MemoryTree = {}): ProjectSpaceBackend & { state: EntriesState } {
  const state: EntriesState = { entries: new Map(), aliases: new Map(Object.entries(initial.aliases ?? {})) };
  for (const folder of initial.folders ?? []) applyToEntries(state, { put: [{ path: normalPath(folder), kind: "folder" }] });
  for (const [path, project] of Object.entries(initial.projects ?? {})) {
    applyToEntries(state, { put: [...foldersOnTheWay(state, path), projectEntry(path, project)] });
  }
  const backend = entriesBackend(async (operation) => {
    const { result, change } = operation(state);
    if (change !== undefined) applyToEntries(state, change);
    // Copied out: the caller's object never is what the backend keeps.
    return structuredClone(result);
  });
  return Object.assign(backend, { state });
}
