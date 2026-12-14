/**
 * **The Local folder on a pretend disk**, for a test that turns it on: the real store (`localFolderStore.ts`) over a
 * client that keeps the projects in memory instead of asking the dev server, and the dev server's HMR events stood in
 * for, wired as the real ones are (`wireLiveReload`). Install it with `resetLocalFolder(local.store)`;
 * `src/test/setup.ts` turns the Local folder off again after each case.
 *
 * ```ts
 * const local = fakeLocalFolder({ projects: { starter: { title: "Starter", files: { "main.ts": "…" } } } });
 * resetLocalFolder(local.store);
 * local.changeOnDisk("starter", { "main.ts": "…" });   // another editor wrote it: the event, then the store reads it
 * local.setDown(true);                                // `yarn local` stopped: every call answers `down`
 * ```
 */
import type { LocalFolderClient } from "../views/machines/projects/localFolderClient";
import { LOCAL_CHANGED_EVENT, LocalFolderStore, wireLiveReload } from "../views/machines/projects/localFolderStore";

/** A project on the pretend disk: its `project.json`'s title (none: the folder's name stands in), its files. */
export type FakeDiskProject = { title?: string; files: Record<string, string> };

export const FAKE_LOCAL_DIR = "/home/reader/machines";

export function fakeLocalFolder({ dir = FAKE_LOCAL_DIR, projects = {} }: { dir?: string; projects?: Record<string, FakeDiskProject> } = {}) {
  const disk = new Map<string, FakeDiskProject>(Object.entries(projects).map(([id, project]) => [id, structuredClone(project)]));
  let down = false;
  /** What the store asked of the server, in order (`write starter/main.ts`, `delete starter/lib/a.ts` …). */
  const calls: string[] = [];
  const DOWN = { kind: "down" } as const;
  const project = (id: string) => disk.get(id);

  const client: LocalFolderClient = {
    list: async () =>
      down
        ? DOWN
        : {
            kind: "projects",
            dir,
            projects: [...disk.keys()].sort().map((id) => ({ id, ...(disk.get(id)!.title !== undefined ? { title: disk.get(id)!.title } : {}), files: Object.keys(disk.get(id)!.files).sort() })),
          },
    read: async (id) => {
      if (down) return DOWN;
      const found = project(id);
      return found === undefined ? { kind: "missing" } : { kind: "project", project: { id, ...(found.title !== undefined ? { title: found.title } : {}), files: { ...found.files } } };
    },
    write: async (id, path, content, overwrite = false) => {
      if (down) return DOWN;
      calls.push(`write ${id}/${path}`);
      const found = project(id);
      if (found === undefined) return { kind: "refused", message: `${id}: no such project in the local folder.` };
      if (Object.hasOwn(found.files, path) && !overwrite) return { kind: "exists", path };
      const created = !Object.hasOwn(found.files, path);
      found.files[path] = content;
      return { kind: "written", path, created };
    },
    deleteFiles: async (id, paths) => {
      if (down) return DOWN;
      calls.push(`delete ${paths.map((path) => `${id}/${path}`).join(" ")}`);
      const found = project(id);
      if (found === undefined || paths.some((path) => !Object.hasOwn(found.files, path))) return { kind: "refused", message: `Not in ${id}.` };
      for (const path of paths) delete found.files[path];
      return { kind: "done" };
    },
    create: async (id, title, files) => {
      if (down) return DOWN;
      calls.push(`create ${id}`);
      if (disk.has(id)) return { kind: "exists", id };
      disk.set(id, { title, files: { ...files } });
      return { kind: "created", id };
    },
    rename: async (id, title) => {
      if (down) return DOWN;
      calls.push(`rename ${id}`);
      const found = project(id);
      if (found === undefined) return { kind: "refused", message: `${id}: not a project.` };
      found.title = title;
      return { kind: "done" };
    },
    move: async (id, to) => {
      if (down) return DOWN;
      calls.push(`move ${id} ${to}`);
      const found = project(id);
      if (found === undefined) return { kind: "refused", message: `${id}: not a project.` };
      if ([...disk.keys()].some((other) => other === to || other.startsWith(`${to}/`) || to.startsWith(`${other}/`))) return { kind: "exists", to };
      disk.delete(id);
      disk.set(to, found);
      return { kind: "moved", to };
    },
    deleteProject: async (id) => {
      if (down) return DOWN;
      calls.push(`delete project ${id}`);
      if (!disk.delete(id)) return { kind: "refused", message: `${id}: not a project.` };
      return { kind: "done" };
    },
  };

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
  const store = new LocalFolderStore(client);
  wireLiveReload(store, hot);

  return {
    store,
    /** The pretend disk: project id → its title and files (change it, then `emit` to say so — or `changeOnDisk`). */
    disk,
    calls,
    /** `yarn local` stopped (`true`) or back (`false`): every call answers `down` meanwhile. */
    setDown: (value: boolean) => {
      down = value;
    },
    /** Someone else wrote a project on disk (`null`: deleted it): the files changed, and the dev server says so. */
    changeOnDisk: (id: string, files: Record<string, string> | null, title?: string) => {
      const before = disk.get(id);
      if (files === null) disk.delete(id);
      else disk.set(id, { ...(title !== undefined ? { title } : before?.title !== undefined ? { title: before.title } : {}), files: { ...files } });
      emit(LOCAL_CHANGED_EVENT, { project: id, paths: Object.keys(files ?? before?.files ?? {}) });
    },
    /** A dev-server event, as it would come. */
    emit,
  };
}

export type FakeLocalFolder = ReturnType<typeof fakeLocalFolder>;
