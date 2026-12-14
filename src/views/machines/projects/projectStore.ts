/**
 * **My projects**: the reader's own projects, each a clone of a shipped example, kept in the browser.
 *
 * - **A stored project** is `{ id, title, files, origin: { exampleId, files }, folder?, created, updated }`: `origin` is
 *   what it was made from (the example's id and its files then, or `null` and the imported code), so "Reset changes"
 *   brings those files back exactly; `folder` the folder of My projects it is in (`team/drafts`; none, the top), which
 *   the sidebar draws and its address doesn't name (`/projects/<id>` wherever it is).
 * - **Behind an interface** ({@link ProjectBackend}): IndexedDB in the browser (`idbBackend.ts`), memory where there
 *   is none (jsdom: the tests, `memoryBackend`).
 * - **One store, read synchronously** ({@link ProjectStore}): it loads the list once (`ready`), then answers from
 *   memory and writes through to the backend. The sidebar and the page subscribe to it (`useSyncExternalStore`),
 *   so a clone added, renamed or deleted shows at once.
 * - **The same surface as the Local folder's** ({@link ProjectsStore}; `localFolderStore.ts`, under `yarn local`): the
 *   page edits a project of either through it.
 */
import { normalFolder, type ProjectFiles } from "./projectFiles";

/** A project the reader may edit, wherever it is kept: My projects (IndexedDB) or the Local folder (on disk). */
export type ProjectRecord = {
  id: string;
  /** The reader's own words (data, shown as written). */
  title: string;
  files: Record<string, string>;
  /** When it was made and last changed, in ms since the epoch. */
  created: number;
  updated: number;
};

export type StoredProject = ProjectRecord & {
  /** What it was made from: a shipped example's id (`null`: imported code) and its files then. */
  origin: { exampleId: string | null; files: Record<string, string> };
  /** The folder of My projects it is in (`team/drafts`); none, or `""`, the top. */
  folder?: string;
};

/**
 * **A store of the reader's projects, read synchronously**: the list once it is in (`ready`), answered from memory,
 * each change in it at once and written behind. My projects' ({@link ProjectStore}) and the Local folder's
 * (`localFolderStore.ts`) both keep it, so the page edits a project the same way wherever it is. `create` answers
 * `null` when the project could not be made (the Local folder's server refused, or is gone: its store says why).
 */
export interface ProjectsStore<P extends ProjectRecord = ProjectRecord> {
  readonly ready: Promise<void>;
  readonly loaded: boolean;
  list(): readonly P[];
  get(id: string | undefined): P | undefined;
  subscribe(listener: () => void): () => void;
  create(made: NewProject): Promise<P | null>;
  update(id: string, change: { title?: string; files?: ProjectFiles }): Promise<void>;
  /**
   * The project moved into `folder` (`team/drafts`; `""`, the top): its id after the move — My projects' the same, the
   * Local folder's its new path on disk — or `null` when it could not be moved (its store says why).
   */
  move(id: string, folder: string): Promise<string | null>;
  remove(id: string): Promise<void>;
}

/** Where stored projects live: every call may be slow (IndexedDB), none is retried. */
export interface ProjectBackend {
  list(): Promise<StoredProject[]>;
  put(project: StoredProject): Promise<void>;
  remove(id: string): Promise<void>;
}

/** Projects kept in memory for the page's life: the tests', and the browser's when it has no IndexedDB. */
export function memoryBackend(initial: readonly StoredProject[] = []): ProjectBackend {
  const projects = new Map(initial.map((project) => [project.id, structuredClone(project)]));
  return {
    list: async () => [...projects.values()].map((project) => structuredClone(project)),
    put: async (project) => {
      projects.set(project.id, structuredClone(project));
    },
    remove: async (id) => {
      projects.delete(id);
    },
  };
}

/** A short random id, unique enough among one reader's projects (`/projects/<id>`). */
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

/** What a new project is made of, and the folder it goes in (none: the top). */
export type NewProject = { title: string; files: ProjectFiles; origin: { exampleId: string | null; files: ProjectFiles }; folder?: string };

/** The reader's projects, in the order they were made. */
export class ProjectStore implements ProjectsStore<StoredProject> {
  private projects: readonly StoredProject[] = [];
  private listeners = new Set<() => void>();
  private loadedFlag = false;
  /** The list is in: every change waits for it, so the list arriving never overwrites one. */
  readonly ready: Promise<void>;
  private readonly backend: ProjectBackend;

  constructor(backend: ProjectBackend) {
    this.backend = backend;
    this.ready = backend
      .list()
      .catch(() => [] as StoredProject[])
      .then((list) => {
        this.projects = [...list].sort((a, b) => a.created - b.created);
        this.loadedFlag = true;
        this.emit();
      });
  }

  /** Has the list come in? Before it has, the store is empty and an unknown id may still arrive. */
  get loaded() {
    return this.loadedFlag;
  }

  /** Every project; a new array after each change (`useSyncExternalStore`'s snapshot). */
  list = (): readonly StoredProject[] => this.projects;

  get = (id: string | undefined): StoredProject | undefined => this.projects.find((project) => project.id === id);

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private replace(next: readonly StoredProject[]) {
    this.projects = next;
    this.emit();
  }

  /** A new project, in the list as soon as the list is in, and written behind. */
  async create(made: NewProject): Promise<StoredProject> {
    await this.ready;
    const now = Date.now();
    let id = newId();
    while (this.get(id) !== undefined) id = newId();
    const project: StoredProject = {
      id,
      title: made.title,
      files: { ...made.files },
      origin: { exampleId: made.origin.exampleId, files: { ...made.origin.files } },
      ...(normalFolder(made.folder) !== "" ? { folder: normalFolder(made.folder) } : {}),
      created: now,
      updated: now,
    };
    this.replace([...this.projects, project]);
    await this.backend.put(project);
    return project;
  }

  /** A project's title or files changed: in the list at once, written behind. An unknown id is ignored. */
  async update(id: string, change: { title?: string; files?: ProjectFiles }): Promise<void> {
    await this.ready;
    const current = this.get(id);
    if (current === undefined) return;
    const next: StoredProject = {
      ...current,
      ...(change.title !== undefined ? { title: change.title } : {}),
      ...(change.files !== undefined ? { files: { ...change.files } } : {}),
      updated: Date.now(),
    };
    this.replace(this.projects.map((project) => (project.id === id ? next : project)));
    await this.backend.put(next);
  }

  /** The project into `folder` (`""`: the top): its id is its id wherever it is. */
  async move(id: string, folder: string): Promise<string | null> {
    await this.ready;
    const current = this.get(id);
    if (current === undefined) return null;
    const { folder: _was, ...rest } = current;
    const into = normalFolder(folder);
    const next: StoredProject = { ...rest, ...(into !== "" ? { folder: into } : {}), updated: Date.now() };
    this.replace(this.projects.map((project) => (project.id === id ? next : project)));
    await this.backend.put(next);
    return id;
  }

  async remove(id: string): Promise<void> {
    await this.ready;
    this.replace(this.projects.filter((project) => project.id !== id));
    await this.backend.remove(id);
  }
}
