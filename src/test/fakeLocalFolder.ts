/**
 * **The Local folder on a pretend disk**, for a test that turns it on: the real store (`projectSpace.ts`) over a
 * storage that keeps the tree in memory — judged as every place judges it (`spaceBackend.ts`' memory backend) —
 * instead of asking the dev server, and the dev server's HMR events stood in for, wired as the real ones are
 * (`wireLiveReload`). Install it with `resetLocalFolder(local.store)`; `src/test/setup.ts` turns the Local folder off
 * again after each case.
 *
 * ```ts
 * const local = fakeLocalFolder({ projects: { starter: { title: "Starter", files: { "main.ts": "…" } } } });
 * resetLocalFolder(local.store);
 * local.changeOnDisk("starter", { "main.ts": "…" });   // another editor wrote it: the event, then the store reads it
 * local.setDown(true);                                // `yarn local` stopped: every call answers `down`
 * ```
 */
import { LOCAL_CHANGED_EVENT, wireLiveReload } from "../views/machines/projects/localFolderStore";
import { ProjectSpace } from "../views/machines/projects/projectSpace";
import { memorySpaceBackend, type Entry, type ProjectSpaceBackend } from "../views/machines/projects/spaceBackend";

/** A project on the pretend disk: its `project.json`'s title (none: an empty `project.json`), its files. */
export type FakeDiskProject = { title?: string; files: Record<string, string>; folders?: string[] };

export const FAKE_LOCAL_DIR = "/home/reader/machines";

export function fakeLocalFolder({ dir = FAKE_LOCAL_DIR, projects = {}, folders = [] }: { dir?: string; projects?: Record<string, FakeDiskProject>; folders?: string[] } = {}) {
  const memory = memorySpaceBackend({
    folders,
    projects: Object.fromEntries(
      Object.entries(projects).map(([path, project]) => [path, { meta: project.title === undefined ? {} : { title: project.title }, files: project.files, ...(project.folders !== undefined ? { folders: project.folders } : {}) }]),
    ),
  });
  let down = false;
  /** What the store asked of the server, in order (`write starter/main.ts`, `move starter team/starter` …). */
  const calls: string[] = [];
  const DOWN = { kind: "down" } as const;
  /** Each call, answering `down` while the server is "stopped", noted when it writes. */
  const through =
    <A extends unknown[], R>(name: string | null, call: (...args: A) => Promise<R>, describe?: (...args: A) => string) =>
    async (...args: A): Promise<R | typeof DOWN> => {
      if (down) return DOWN;
      if (name !== null) calls.push(`${name} ${describe?.(...args) ?? String(args[0])}`);
      return call(...args);
    };
  const client: ProjectSpaceBackend = {
    tree: async () => (down ? DOWN : { ...(await memory.tree()), dir }),
    read: through(null, memory.read),
    createProject: through("create", memory.createProject),
    writeMeta: through("meta", memory.writeMeta),
    writeFile: through("write", memory.writeFile, (path, file) => `${path}/${file}`),
    deleteFiles: through("delete", memory.deleteFiles, (path, files) => files.map((file) => `${path}/${file}`).join(" ")),
    writeFolders: through("folders", memory.writeFolders, (path, folders) => `${path} [${folders.join(" ")}]`),
    createFolder: through("folder", memory.createFolder),
    move: through("move", memory.move, (from, to) => `${from} ${to}`),
    remove: through("remove", memory.remove),
  } as ProjectSpaceBackend;

  // The dev server's events, as `import.meta.hot` delivers them.
  const listeners = new Map<string, ((data: unknown) => void)[]>();
  const hot = {
    on: (event: string, listener: (data: unknown) => void) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
    },
  };
  const emit = (event: string, data?: unknown) => {
    for (const listener of listeners.get(event) ?? []) listener(data);
  };
  const store = new ProjectSpace(client);
  wireLiveReload(store, hot);

  /** The pretend disk, read: a project's title and files (`undefined`: none at that path), its folders. */
  const disk = {
    get: (path: string): (FakeDiskProject & { meta: Record<string, unknown> }) | undefined => {
      const entry = memory.state.entries.get(path);
      if (entry?.kind !== "project") return undefined;
      const title = typeof entry.meta.title === "string" ? entry.meta.title : undefined;
      return { ...(title !== undefined ? { title } : {}), meta: { ...entry.meta }, files: { ...entry.files }, folders: [...(entry.folders ?? [])] };
    },
    has: (path: string) => memory.state.entries.get(path)?.kind === "project",
    folders: () => [...memory.state.entries.values()].filter((entry) => entry.kind === "folder").map((entry) => entry.path),
  };

  return {
    store,
    disk,
    calls,
    /** `yarn local` stopped (`true`) or back (`false`): every call answers `down` meanwhile. */
    setDown: (value: boolean) => {
      down = value;
    },
    /**
     * Someone else wrote a project on disk (`null`: deleted it; `title` its project.json's, else kept): the files
     * changed, and the dev server says so.
     */
    changeOnDisk: (path: string, files: Record<string, string> | null, title?: string) => {
      const before = disk.get(path);
      if (files === null) memory.state.entries.delete(path);
      else memory.state.entries.set(path, { path, kind: "project", meta: { ...(before?.meta ?? {}), ...(title !== undefined ? { title } : {}) }, files: { ...files } });
      emit(LOCAL_CHANGED_EVENT, { project: path, paths: Object.keys(files ?? before?.files ?? {}) });
    },
    /** Someone else changed the tree on disk (a folder made, a project's folder moved): `change` it, then the event. */
    changeTreeOnDisk: (change: (entries: Map<string, Entry>) => void) => {
      change(memory.state.entries);
      emit(LOCAL_CHANGED_EVENT, { project: null, paths: [] });
    },
    /** A dev-server event, as it would come. */
    emit,
  };
}

export type FakeLocalFolder = ReturnType<typeof fakeLocalFolder>;
