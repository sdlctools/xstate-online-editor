/**
 * **The Local folder's store** (`.claude/rules/local-folder.md`): the projects of the folder `yarn local` serves, kept
 * as My projects' store keeps the browser's (`ProjectsStore`: read synchronously, each change in it at once and
 * written behind), through the dev server's handler (`localFolderClient.ts`). Loaded only by `localFolder.ts`, only
 * under `yarn local`.
 *
 * - **Loading**: the list, then each project's files (`ready`). Nothing answering is `down`, a refusal `refused`
 *   (`snapshot().connection`); the sidebar and the page say so, and `refresh()` (Retry) tries again.
 * - **Writing**: a project's changes go one after another (a queue per project). Each write sends what differs from
 *   what the store knows is on disk — the files it read or last wrote there — so a write the server didn't take
 *   (`problem`, or `down`) is sent again with the next change, or by `refresh()`.
 * - **Live reload**: a change on disk comes as the dev server's HMR event ({@link LOCAL_CHANGED_EVENT},
 *   {@link wireLiveReload}); the project is read again, in its queue (after the writes under way), and taken only when
 *   it differs from what the store knows is there — so the store's own writes, which the server doesn't send back
 *   anyway, never come back as a change. A change taken counts in the project's `diskRevision`: the page reloads it.
 *   A change of the page's still queued to be written is not overwritten: the project is read again after its write.
 *   A change in no project (a project's folder moved or deleted on disk, or made there) reads the list again.
 * - **Folders**: a project's id is its path in the folder (`team/drafts/starter`); one is made in a folder
 *   (`NewProject.folder`), or moved to another (`move`: its folder renamed on disk, its id with it).
 */
import type { LocalFolderSnapshot, LocalProject, LocalProjectsStore } from "./localFolder";
import { localFolderClient, type LocalFolderClient, type LocalProjectFiles } from "./localFolderClient";
import { filesDiffer, lastSegment, normalFolder, type ProjectFiles } from "./projectFiles";
import type { NewProject } from "./projectStore";

/** The HMR event a change on disk comes as — `LOCAL_CHANGED_EVENT` in `plugins/localProjectsStorage.ts`. */
export const LOCAL_CHANGED_EVENT = "xstate-online-editor:local-changed";

/** A folder's name from a project's words: lower-case letters, digits and dashes (`Starter (yours)` → `starter-yours`). */
export const folderNameOf = (text: string): string =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/, "") || "project";

const byId = (projects: readonly LocalProject[]) => [...projects].sort((a, b) => a.id.localeCompare(b.id));

/** A call's answer, as far as the store cares: through, or not (and why). */
type Answer = { kind: string; message?: string };
const THROUGH = new Set(["projects", "project", "missing", "written", "created", "done", "moved"]);

export class LocalFolderStore implements LocalProjectsStore {
  private state: LocalFolderSnapshot = { projects: [], dir: undefined, connection: "loading", problem: undefined };
  private listeners = new Set<() => void>();
  private loadedFlag = false;
  readonly ready: Promise<void>;
  private readonly client: LocalFolderClient;
  /** Each project's files and title on disk, as far as the store knows: what it read there or last wrote. */
  private readonly onDisk = new Map<string, ProjectFiles>();
  private readonly titleOnDisk = new Map<string, string>();
  /** Each project's writes and reads, one after another. */
  private readonly queues = new Map<string, Promise<void>>();
  /** Each project's writes queued and not started: a read that ends while one is is made again after it. */
  private readonly syncsDue = new Map<string, number>();

  constructor(client: LocalFolderClient = localFolderClient) {
    this.client = client;
    this.ready = this.load().then(() => {
      this.loadedFlag = true;
      this.emit();
    });
  }

  get loaded() {
    return this.loadedFlag;
  }

  snapshot = (): LocalFolderSnapshot => this.state;
  list = (): readonly LocalProject[] => this.state.projects;
  get = (id: string | undefined): LocalProject | undefined => this.state.projects.find((project) => project.id === id);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private set(change: Partial<LocalFolderSnapshot>) {
    this.state = { ...this.state, ...change };
    this.emit();
  }

  /**
   * Whether a call went through; when not, why noted: `down` (nothing answers), or the refusal as the `problem`. A
   * write that goes through clears the last one's problem.
   */
  private settle(answer: Answer, write: boolean): boolean {
    if (answer.kind === "down") {
      this.set({ connection: "down" });
      return false;
    }
    if (!THROUGH.has(answer.kind)) {
      this.set({ connection: "ok", problem: answer.message ?? `Not done: ${answer.kind}.` });
      return false;
    }
    if (this.state.connection !== "ok" || (write && this.state.problem !== undefined)) this.set({ connection: "ok", ...(write ? { problem: undefined } : {}) });
    return true;
  }

  private enqueue(id: string, task: () => Promise<void>): Promise<void> {
    const run = (this.queues.get(id) ?? Promise.resolve()).then(task).catch(() => undefined);
    this.queues.set(id, run);
    return run;
  }

  /**
   * A project as read from disk, taken when it differs from what the store last knew was there (its files or its
   * title): then its `diskRevision` counts one more. `false` when it was what the store knew.
   */
  private take(read: LocalProjectFiles): boolean {
    const title = read.title ?? read.id;
    const known = this.get(read.id);
    const disk = this.onDisk.get(read.id);
    if (known !== undefined && disk !== undefined && !filesDiffer(disk, read.files) && this.titleOnDisk.get(read.id) === title) return false;
    this.onDisk.set(read.id, read.files);
    this.titleOnDisk.set(read.id, title);
    const now = Date.now();
    const project: LocalProject = {
      id: read.id,
      title,
      files: { ...read.files },
      created: known?.created ?? now,
      updated: now,
      diskRevision: known === undefined ? 0 : known.diskRevision + 1,
    };
    this.set({ projects: byId([...this.state.projects.filter((candidate) => candidate.id !== read.id), project]) });
    return true;
  }

  private forget(id: string) {
    this.onDisk.delete(id);
    this.titleOnDisk.delete(id);
    if (this.get(id) !== undefined) this.set({ projects: this.state.projects.filter((project) => project.id !== id) });
  }

  /** The list, then each project in it: new and changed ones taken, gone ones forgotten, unsaved changes sent. */
  private async load(): Promise<void> {
    const listed = await this.client.list();
    if (listed.kind === "down") return void this.set({ connection: "down" });
    if (listed.kind === "refused") return void this.set({ connection: "refused", problem: listed.message });
    const answers = await Promise.all(listed.projects.map((project) => this.client.read(project.id)));
    if (answers.some((answer) => answer.kind === "down")) return void this.set({ connection: "down" });
    this.set({ dir: listed.dir, connection: "ok" });
    const ids = new Set<string>();
    for (const answer of answers) {
      if (answer.kind !== "project") continue;
      ids.add(answer.project.id);
      this.take(answer.project);
    }
    for (const project of this.state.projects) if (!ids.has(project.id)) this.forget(project.id);
    // A change the server didn't take before (it was down): sent now.
    for (const id of ids) void this.sync(id);
  }

  refresh(): Promise<void> {
    this.set({ connection: this.state.connection === "ok" ? "ok" : "loading" });
    return this.load();
  }

  reloadProject(id: string): Promise<void> {
    return this.enqueue(id, async () => {
      const answer = await this.client.read(id);
      if (!this.settle(answer, false)) return;
      // The page changed it and its write is queued after this read: what was read is older than what the store
      // holds. Read again once it is written.
      if ((this.syncsDue.get(id) ?? 0) > 0) return void this.reloadProject(id);
      if (answer.kind === "missing") this.forget(id);
      else if (answer.kind === "project") this.take(answer.project);
    });
  }

  /** What the store holds of a project and the disk hasn't, written: its title, its files changed or new, its files gone. */
  private sync(id: string): Promise<void> {
    this.syncsDue.set(id, (this.syncsDue.get(id) ?? 0) + 1);
    return this.enqueue(id, async () => {
      this.syncsDue.set(id, (this.syncsDue.get(id) ?? 1) - 1);
      const project = this.get(id);
      if (project === undefined || !this.onDisk.has(id)) return;
      if (project.title !== this.titleOnDisk.get(id)) {
        if (!this.settle(await this.client.rename(id, project.title), true)) return;
        this.titleOnDisk.set(id, project.title);
      }
      for (const [path, text] of Object.entries(project.files)) {
        if (this.onDisk.get(id)?.[path] === text) continue;
        if (!this.settle(await this.client.write(id, path, text, true), true)) return;
        this.onDisk.set(id, { ...this.onDisk.get(id), [path]: text });
      }
      const gone = Object.keys(this.onDisk.get(id) ?? {}).filter((path) => !Object.hasOwn(project.files, path));
      if (gone.length === 0) return;
      if (!this.settle(await this.client.deleteFiles(id, gone), true)) return;
      const rest = { ...this.onDisk.get(id) };
      for (const path of gone) delete rest[path];
      this.onDisk.set(id, rest);
    });
  }

  /**
   * A new project's folder, named from the example it is cloned from (or its title): `starter`, else `starter-2` …,
   * the first that no project nor anything else in the folder has. `null` when it could not be made (`problem`).
   */
  async create(made: NewProject): Promise<LocalProject | null> {
    await this.ready;
    const base = folderNameOf(made.origin.exampleId ?? made.title);
    const folder = normalFolder(made.folder);
    const taken = new Set(this.state.projects.map((project) => project.id));
    for (let n = 1; n <= 50; n++) {
      const id = `${folder === "" ? "" : `${folder}/`}${n === 1 ? base : `${base}-${n}`}`;
      if (taken.has(id)) continue;
      const answer = await this.client.create(id, made.title, made.files);
      if (answer.kind === "exists") continue;
      if (!this.settle(answer, true)) return null;
      this.onDisk.set(id, { ...made.files });
      this.titleOnDisk.set(id, made.title);
      const now = Date.now();
      const project: LocalProject = { id, title: made.title, files: { ...made.files }, created: now, updated: now, diskRevision: 0 };
      this.set({ projects: byId([...this.state.projects, project]) });
      return project;
    }
    this.set({ problem: `No free folder name for ${base}.` });
    return null;
  }

  /** A project's title or files changed: in the list at once, written behind (what differs from the disk). */
  async update(id: string, change: { title?: string; files?: ProjectFiles }): Promise<void> {
    await this.ready;
    const current = this.get(id);
    if (current === undefined) return;
    const next: LocalProject = {
      ...current,
      ...(change.title !== undefined ? { title: change.title } : {}),
      ...(change.files !== undefined ? { files: { ...change.files } } : {}),
      updated: Date.now(),
    };
    this.set({ projects: this.state.projects.map((project) => (project.id === id ? next : project)) });
    await this.sync(id);
  }

  /**
   * A project's folder moved on disk into `folder` (`""`: the top), its name kept — or, when that is taken there, the
   * first `<name>-2` … that isn't. After the writes queued for it; its id the new path from then on, in the list, what
   * the store knows of the disk and its queue. `null` when it could not be moved (`problem`).
   */
  async move(id: string, folder: string): Promise<string | null> {
    await this.ready;
    const into = normalFolder(folder);
    const name = lastSegment(id);
    const pathOf = (n: number) => `${into === "" ? "" : `${into}/`}${n === 1 ? name : `${name}-${n}`}`;
    if (pathOf(1) === id) return id;
    let moved: string | null = null;
    await this.enqueue(id, async () => {
      if (this.get(id) === undefined) return;
      const taken = new Set(this.state.projects.map((project) => project.id));
      for (let n = 1; n <= 50; n++) {
        const to = pathOf(n);
        if (taken.has(to)) continue;
        const answer = await this.client.move(id, to);
        if (answer.kind === "exists") continue;
        if (!this.settle(answer, true)) return;
        moved = to;
        break;
      }
      if (moved === null) {
        if (this.state.problem === undefined) this.set({ problem: `No free folder name for ${name} in ${into || "the local folder"}.` });
        return;
      }
      const to: string = moved;
      for (const map of [this.onDisk, this.titleOnDisk] as Map<string, unknown>[]) {
        if (map.has(id)) map.set(to, map.get(id));
        map.delete(id);
      }
      this.queues.set(to, this.queues.get(id) ?? Promise.resolve());
      this.set({ projects: byId(this.state.projects.map((project) => (project.id === id ? { ...project, id: to, updated: Date.now() } : project))) });
    });
    return moved;
  }

  /** A project deleted from disk: out of the list at once, back in it if the server didn't delete it. */
  async remove(id: string): Promise<void> {
    await this.ready;
    const project = this.get(id);
    if (project === undefined) return;
    this.set({ projects: this.state.projects.filter((candidate) => candidate.id !== id) });
    await this.enqueue(id, async () => {
      if (this.settle(await this.client.deleteProject(id), true)) {
        this.onDisk.delete(id);
        this.titleOnDisk.delete(id);
      } else this.set({ projects: byId([...this.state.projects, project]) });
    });
  }
}

/** What the store hears from the dev server: Vite's `import.meta.hot`, or a test's stand-in. */
export type HotEvents = { on(event: string, listener: (data: unknown) => void): void };

/**
 * **Live reload**: a change on disk (`{ project, paths }`) reads the project again, one in no project (`project`
 * `null`: a project's folder moved, deleted or made) the list; the dev server's socket back after it was gone (the
 * store `down`) reads everything again.
 */
export function wireLiveReload(store: LocalProjectsStore, hot: HotEvents) {
  hot.on(LOCAL_CHANGED_EVENT, (data) => {
    const project = typeof data === "object" && data !== null ? (data as { project?: unknown }).project : undefined;
    if (typeof project === "string") void store.reloadProject(project);
    else if (project === null) void store.refresh();
  });
  hot.on("vite:ws:connect", () => {
    if (store.snapshot().connection === "down") void store.refresh();
  });
}

/** The store `localFolder.ts` installs: over the real client, hearing the dev server's events. */
export function createLocalFolderStore(client: LocalFolderClient = localFolderClient, hot: HotEvents | undefined = import.meta.hot): LocalProjectsStore {
  const store = new LocalFolderStore(client);
  if (hot !== undefined) wireLiveReload(store, hot);
  return store;
}
