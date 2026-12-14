/**
 * **A place's projects, kept** — My projects (IndexedDB) and the Local folder (the disk, under `yarn local`) alike,
 * each over its storage (`spaceBackend.ts`): the tree of folders and projects (`projectPaths.ts`), read synchronously
 * by the sidebar and the page (`useSyncExternalStore`), each change in it at once and written behind.
 *
 * - **Loading**: the tree, then each project's files (`ready`). Nothing answering is `down`, a refusal `refused`
 *   (`snapshot().connection`); the sidebar and the page say so, and `refresh()` (Retry) tries again.
 * - **One queue**: every write, read and move of the place goes one after another, so a move never races an edit.
 *   Each write sends what differs from what the store knows the storage holds (what it read or last wrote: `stored`),
 *   so a write the storage didn't take (`problem`, or `down`) is sent again with the next change, or by `refresh()`.
 * - **Re-read** (`reloadProject`, `refresh`: the disk's live reload, `localFolderStore.ts`): taken only when it differs
 *   from what the store knows is stored, counted in the project's `diskRevision` (the page reloads it then). A change
 *   of the page's still queued is never overwritten: the project is read again after its write.
 * - **Moves** (a project or a folder, `move`, `moveProject`): every project under it takes its new path, in the list,
 *   in what the store knows is stored, in its queue; `movedPath` follows a path the page held to where it went.
 *
 * Every operation answers an {@link SpaceOutcome}: done (and where), or why not, for the screen to word.
 */
import { emptyFolders, filesDiffer, foldersDiffer, projectFolders, type ProjectFiles } from "./projectFiles";
import { metaDiffers, type ProjectMeta } from "./projectMeta";
import { freePath, isWithin, joinPath, moveProblem, parentPath, pathProblem, type MoveProblem } from "./projectPaths";
import type { DoneResult, ProjectData, ProjectSpaceBackend } from "./spaceBackend";

/** A project of the place: its path, its `project.json`, its files' text, its empty folders. */
export type SpaceProject = {
  path: string;
  meta: ProjectMeta;
  files: Readonly<Record<string, string>>;
  /** Its own folders that hold nothing, the deepest of each line (`projectFiles.ts`' `emptyFolders`). */
  folders: readonly string[];
  /** Counts the times it was found changed in its storage by someone else (the disk): the page reloads it then. */
  diskRevision: number;
};

/**
 * Whether the storage answers: `loading` until it first has, `ok`, `down` (nothing answers: the dev server stopped),
 * `refused` (it answered no to the tree itself).
 */
export type SpaceConnection = "loading" | "ok" | "down" | "refused";

/** What the place is now: a new object after each change (`useSyncExternalStore`'s snapshot). */
export type SpaceSnapshot = {
  /** Every folder that is no project, empty ones too, by path. */
  folders: readonly string[];
  /** Every project, by path. */
  projects: readonly SpaceProject[];
  /** Where it is (the Local folder's path on disk), once its storage has said. */
  dir: string | undefined;
  connection: SpaceConnection;
  /** Why the last write was refused or not made (the storage's words, English), until one is made. */
  problem: string | undefined;
};

/** Why an operation wasn't done: something is there, nothing is, a path it can't take, the storage's no, or none answering. */
export type SpaceFailure = { kind: "failed"; reason: "exists" | "missing" | "down" | "refused" | MoveProblem; message?: string };
export type SpaceOutcome = { kind: "done"; path: string } | SpaceFailure;

const byPath = <T extends { path: string }>(items: readonly T[]) => [...items].sort((a, b) => a.path.localeCompare(b.path));
const sortedPaths = (paths: Iterable<string>) => [...new Set(paths)].sort((a, b) => a.localeCompare(b));

export class ProjectSpace {
  private state: SpaceSnapshot = { folders: [], projects: [], dir: undefined, connection: "loading", problem: undefined };
  private listeners = new Set<() => void>();
  private loadedFlag = false;
  readonly ready: Promise<void>;
  private readonly backend: ProjectSpaceBackend;
  /** Each project's files and `project.json` in its storage, as far as the store knows: what it read there or last wrote. */
  private readonly stored = new Map<string, ProjectData>();
  /** The place's operations, one after another. */
  private queue: Promise<unknown> = Promise.resolve();
  /** Each project's writes queued and not started: a read that ends while one is is made again after it. */
  private readonly syncsDue = new Map<string, number>();
  /** Where each path moved to in this page's life (`movedPath`). */
  private readonly moves = new Map<string, string>();
  /** Old addresses' ids → the paths they name now (`ProjectSpaceBackend.aliases`). */
  private aliasMap: Readonly<Record<string, string>> = {};

  constructor(backend: ProjectSpaceBackend) {
    this.backend = backend;
    this.ready = this.load().then(() => {
      this.loadedFlag = true;
      this.emit();
    });
  }

  /** Has the tree come in (answered or not)? Before it has, the place is empty and an unknown path may still arrive. */
  get loaded() {
    return this.loadedFlag;
  }

  snapshot = (): SpaceSnapshot => this.state;
  list = (): readonly SpaceProject[] => this.state.projects;
  get = (path: string | undefined): SpaceProject | undefined => this.state.projects.find((project) => project.path === path);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Where `path` is now, following the moves made since the page opened (itself when it didn't move). */
  movedPath(path: string): string {
    let at = path;
    for (let guard = 0; guard < 64; guard++) {
      const moved = [...this.moves].find(([from]) => isWithin(at, from));
      if (moved === undefined) return at;
      at = `${moved[1]}${at.slice(moved[0].length)}`;
    }
    return at;
  }

  /** The path an old address's id names now (My projects' from before paths), if any. */
  aliasOf = (id: string): string | undefined => this.aliasMap[id];

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private set(change: Partial<SpaceSnapshot>) {
    this.state = { ...this.state, ...change };
    this.emit();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** A storage's answer as an outcome; a failure noted (`down`, or the refusal as the `problem`). */
  private outcome(answer: DoneResult, path: string): SpaceOutcome {
    if (answer.kind === "done") {
      if (this.state.connection !== "ok" || this.state.problem !== undefined) this.set({ connection: "ok", problem: undefined });
      return { kind: "done", path };
    }
    if (answer.kind === "down") {
      this.set({ connection: "down" });
      return { kind: "failed", reason: "down" };
    }
    if (answer.kind === "refused") {
      this.set({ connection: "ok", problem: answer.message });
      return { kind: "failed", reason: "refused", message: answer.message };
    }
    return { kind: "failed", reason: answer.kind };
  }

  /** A write's answer: through, or not (and why noted). */
  private wrote(answer: DoneResult): boolean {
    return this.outcome(answer, "").kind === "done";
  }

  /**
   * A project as read, taken when it differs from what the store knew was stored (its files or its description):
   * then its `diskRevision` counts one more. `false` when it was what the store knew.
   */
  private take(path: string, read: ProjectData): boolean {
    const known = this.get(path);
    const stored = this.stored.get(path);
    const folders = emptyFolders(Object.keys(read.files), read.folders ?? []);
    if (known !== undefined && stored !== undefined && !filesDiffer(stored.files, read.files) && !metaDiffers(stored.meta, read.meta) && !foldersDiffer(stored.folders, folders)) return false;
    this.stored.set(path, { meta: read.meta, files: read.files, folders });
    const project: SpaceProject = { path, meta: read.meta, files: { ...read.files }, folders, diskRevision: known === undefined ? 0 : known.diskRevision + 1 };
    this.set({ projects: byPath([...this.state.projects.filter((candidate) => candidate.path !== path), project]) });
    return true;
  }

  private forget(path: string) {
    this.stored.delete(path);
    if (this.get(path) !== undefined) this.set({ projects: this.state.projects.filter((project) => project.path !== path) });
  }

  /** The tree, then each project in it: new and changed ones taken, gone ones forgotten, unsaved changes sent. */
  private async load(): Promise<void> {
    const tree = await this.backend.tree();
    if (tree.kind === "down") return void this.set({ connection: "down" });
    if (tree.kind === "refused") return void this.set({ connection: "refused", problem: tree.message });
    const answers = await Promise.all(tree.projects.map(async (project) => [project.path, await this.backend.read(project.path)] as const));
    if (answers.some(([, answer]) => answer.kind === "down")) return void this.set({ connection: "down" });
    this.aliasMap = (await this.backend.aliases?.()) ?? {};
    const paths = new Set<string>();
    for (const [path, answer] of answers) {
      if (answer.kind !== "project") continue;
      paths.add(path);
      this.take(path, answer.project);
    }
    for (const project of this.state.projects) if (!paths.has(project.path)) this.forget(project.path);
    // Settled only now, its projects in: a reader never sees it answered and empty in between.
    this.set({ dir: tree.dir, connection: "ok", folders: sortedPaths(tree.folders) });
    // A change the storage didn't take before (it was down): sent now.
    for (const path of paths) void this.sync(path);
  }

  /** Everything read again (Retry; the dev server back; a change on disk outside any project). */
  refresh(): Promise<void> {
    this.set({ connection: this.state.connection === "ok" ? "ok" : "loading" });
    return this.enqueue(() => this.load());
  }

  /** One project read again (it changed in its storage): taken when it differs from what the store last wrote. */
  reloadProject(path: string): Promise<void> {
    return this.enqueue(async () => {
      const answer = await this.backend.read(path);
      if (answer.kind === "down") return void this.set({ connection: "down" });
      if (answer.kind === "refused") return;
      // The page changed it and its write is queued after this read: what was read is older than what the store
      // holds. Read again once it is written.
      if ((this.syncsDue.get(path) ?? 0) > 0) return void this.reloadProject(path);
      if (answer.kind === "missing") this.forget(path);
      else {
        if (this.get(path) === undefined) this.set({ folders: this.state.folders.filter((folder) => folder !== path) });
        this.take(path, answer.project);
      }
    });
  }

  /** What the store holds of a project and its storage hasn't, written: its description, its files changed or new, its files gone. */
  private sync(path: string): Promise<void> {
    this.syncsDue.set(path, (this.syncsDue.get(path) ?? 0) + 1);
    return this.enqueue(async () => {
      this.syncsDue.set(path, (this.syncsDue.get(path) ?? 1) - 1);
      const project = this.get(path);
      const stored = this.stored.get(path);
      if (project === undefined || stored === undefined) return;
      if (metaDiffers(project.meta, stored.meta)) {
        if (!this.wrote(await this.backend.writeMeta(path, project.meta))) return;
        this.stored.set(path, { ...this.stored.get(path)!, meta: project.meta });
      }
      for (const [file, text] of Object.entries(project.files)) {
        if (this.stored.get(path)?.files[file] === text) continue;
        if (!this.wrote(await this.backend.writeFile(path, file, text))) return;
        const now = this.stored.get(path)!;
        this.stored.set(path, { ...now, files: { ...now.files, [file]: text } });
      }
      const gone = Object.keys(this.stored.get(path)?.files ?? {}).filter((file) => !Object.hasOwn(project.files, file));
      if (gone.length > 0) {
        if (!this.wrote(await this.backend.deleteFiles(path, gone))) return;
        const now = this.stored.get(path)!;
        const rest = { ...now.files };
        for (const file of gone) delete rest[file];
        this.stored.set(path, { ...now, files: rest });
      }
      // Its empty folders last, its files in place: a folder emptied by a delete above is kept, or goes, as it says —
      // said too when a deleted file's folder is the project's no more, the list unchanged (a folder renamed or deleted
      // with only files in it: left empty on disk by the delete, it goes).
      const kept = projectFolders(Object.keys(project.files), project.folders);
      const left = gone.some((file) => parentPath(file) !== "" && !kept.includes(parentPath(file)));
      if (left || foldersDiffer(this.stored.get(path)?.folders, project.folders)) {
        if (!this.wrote(await this.backend.writeFolders(path, project.folders))) return;
        this.stored.set(path, { ...this.stored.get(path)!, folders: project.folders });
      }
    });
  }

  /** Is `path` inside a project (a project's folders are its files')? */
  private inProject = (path: string): boolean => this.state.projects.some((project) => project.path !== path && isWithin(path, project.path));

  /** Is anything at `path` (a project, a folder, or something in it), as far as the store knows? */
  private taken = (path: string): boolean =>
    this.state.projects.some((project) => isWithin(project.path, path) || isWithin(path, project.path)) || this.state.folders.some((folder) => isWithin(folder, path));

  /** The folders on the way to `path`, which its storage made with it. */
  private withFoldersTo(path: string): string[] {
    const folders = [...this.state.folders];
    for (let up = parentPath(path); up !== ""; up = parentPath(up)) folders.push(up);
    return sortedPaths(folders);
  }

  /**
   * **A new project** in `folder` (`""`: the top) named `name` — or, when that is taken, the first `<name>-2` … that
   * isn't (the storage saying `exists` counts too).
   */
  createProject(folder: string, name: string, project: ProjectData): Promise<SpaceOutcome> {
    return this.enqueue(async () => {
      await this.ready;
      if (folder !== "" && this.inProject(`${folder}/${name}`)) return { kind: "failed", reason: "intoProject" };
      // Paths the storage said were taken although the store didn't know them.
      const tried = new Set<string>();
      for (let tries = 0; tries < 50; tries++) {
        const path = freePath(folder, name, (candidate) => this.taken(candidate) || tried.has(candidate));
        tried.add(path);
        const problem = pathProblem(path);
        if (problem !== null) return { kind: "failed", reason: problem };
        const answer = await this.backend.createProject(path, project);
        if (answer.kind === "exists") continue;
        const outcome = this.outcome(answer, path);
        if (outcome.kind === "done") {
          const folders = emptyFolders(Object.keys(project.files), project.folders ?? []);
          this.stored.set(path, { meta: project.meta, files: { ...project.files }, folders });
          this.set({ folders: this.withFoldersTo(path), projects: byPath([...this.state.projects, { path, meta: project.meta, files: { ...project.files }, folders, diskRevision: 0 }]) });
        }
        return outcome;
      }
      return { kind: "failed", reason: "exists" };
    });
  }

  /**
   * A project's description or files changed: in the list at once, written behind (what differs from its storage) —
   * queued at once too, so an operation asked for after it (a move) runs after its write. A project not in the list
   * (the tree not in yet) is let be.
   */
  update(path: string, change: { meta?: ProjectMeta; files?: ProjectFiles; folders?: readonly string[] }): Promise<void> {
    const current = this.get(path);
    if (current === undefined) return Promise.resolve();
    const files = change.files !== undefined ? { ...change.files } : current.files;
    // Its folders as they were, unless the change says them: a folder emptied of its files stays, as on disk.
    const folders = emptyFolders(Object.keys(files), change.folders ?? projectFolders(Object.keys(current.files), current.folders));
    const next: SpaceProject = { ...current, ...(change.meta !== undefined ? { meta: change.meta } : {}), files, folders };
    this.set({ projects: this.state.projects.map((project) => (project.path === path ? next : project)) });
    return this.sync(path);
  }

  /** **A new folder** at `path` (and the folders on the way). */
  createFolder(path: string): Promise<SpaceOutcome> {
    return this.enqueue(async () => {
      await this.ready;
      const problem = pathProblem(path);
      if (problem !== null) return { kind: "failed", reason: problem };
      if (this.inProject(path)) return { kind: "failed", reason: "intoProject" };
      if (this.taken(path)) return { kind: "failed", reason: "exists" };
      const outcome = this.outcome(await this.backend.createFolder(path), path);
      if (outcome.kind === "done") this.set({ folders: sortedPaths([...this.withFoldersTo(path), path]) });
      return outcome;
    });
  }

  /**
   * **A project or a folder moved** to `to` (renamed, or into another folder), with all it holds — after the writes
   * queued for it. Every project under it takes its new path.
   */
  move(from: string, to: string): Promise<SpaceOutcome> {
    return this.enqueue(async () => {
      await this.ready;
      const problem = moveProblem(from, to, { folders: this.state.folders, projects: this.state.projects.map((project) => project.path) });
      if (problem !== null) return { kind: "failed", reason: problem };
      if (this.get(from) === undefined && !this.state.folders.includes(from)) return { kind: "failed", reason: "missing" };
      const wasFolder = this.state.folders.includes(from);
      const outcome = this.outcome(await this.backend.move(from, to), to);
      if (outcome.kind === "done") this.rekey(from, to, wasFolder);
      return outcome;
    });
  }

  /** **A project into `folder`**, its name kept — or the first `<name>-2` … free there. */
  moveProject(path: string, folder: string): Promise<SpaceOutcome> {
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (joinPath(folder, name) === path) return Promise.resolve({ kind: "done", path });
    return this.move(path, freePath(folder, name, this.taken));
  }

  /** Everything under `from` now under `to`: the list, the folders, what the store knows is stored, the queues' counts. */
  private rekey(from: string, to: string, wasFolder: boolean) {
    const renamed = (path: string) => (isWithin(path, from) ? `${to}${path.slice(from.length)}` : path);
    for (const map of [this.stored, this.syncsDue] as Map<string, unknown>[]) {
      for (const [path, value] of [...map]) {
        if (!isWithin(path, from)) continue;
        map.delete(path);
        map.set(renamed(path), value);
      }
    }
    this.moves.set(from, to);
    this.aliasMap = Object.fromEntries(Object.entries(this.aliasMap).map(([id, path]) => [id, renamed(path)]));
    // A folder takes what it holds with it; a project's own folders are no folders of the tree. The folders on the way
    // to where it went were made with it.
    this.set({
      folders: sortedPaths([...this.withFoldersTo(to).map(renamed), ...(wasFolder ? [to] : [])]),
      projects: byPath(this.state.projects.map((project) => (isWithin(project.path, from) ? { ...project, path: renamed(project.path) } : project))),
    });
  }

  /** **A project, or a folder and all it holds, deleted** — after the writes queued for it. */
  remove(path: string): Promise<SpaceOutcome> {
    return this.enqueue(async () => {
      await this.ready;
      const outcome = this.outcome(await this.backend.remove(path), path);
      if (outcome.kind !== "done") return outcome;
      for (const project of this.state.projects) if (isWithin(project.path, path)) this.stored.delete(project.path);
      this.aliasMap = Object.fromEntries(Object.entries(this.aliasMap).filter(([, target]) => !isWithin(target, path)));
      this.set({
        folders: this.state.folders.filter((folder) => !isWithin(folder, path)),
        projects: this.state.projects.filter((project) => !isWithin(project.path, path)),
      });
      return outcome;
    });
  }
}
