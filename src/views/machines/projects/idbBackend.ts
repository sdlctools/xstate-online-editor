/**
 * **My projects in IndexedDB** — the tree of folders and projects (`spaceBackend.ts`' entries) in the database
 * `xstate-online-editor`, version 2:
 *
 * - object store `entries`, keyed by `path`: a folder `{ path, kind: "folder" }` or a project
 *   `{ path, kind: "project", meta, files }` (its `project.json` as an object, its files' text);
 * - object store `aliases`, keyed by `id`: `{ id, path }`, the address of a project from before paths
 *   (`/projects/<id>`) and the path it has now.
 *
 * Every operation runs in **one transaction** over both stores: the entries read, judged as every place judges them
 * (`entryOperations`), what changed written.
 *
 * **Version 1** kept each project as a record `{ id, title, files, origin: { exampleId, files }, folder?, created,
 * updated }` in the store `projects`. Opening the database moves them into the tree ({@link migrateV1}) in the same
 * upgrade, and drops the old store.
 */
import { newMeta, type ProjectMeta } from "./projectMeta";
import { freePath, NAME, segmentsOf, slugOf } from "./projectPaths";
import { LEGACY_EXAMPLE_IDS } from "./shipped";
import { entriesBackend, type EntriesChange, type EntriesState, type Entry, type EntriesOperation, type ProjectSpaceBackend } from "./spaceBackend";

export const PROJECTS_DATABASE = "xstate-online-editor";
export const DATABASE_VERSION = 2;
export const ENTRIES_STORE = "entries";
export const ALIASES_STORE = "aliases";
/** Version 1's store: one record per project, by a random id. */
export const V1_STORE = "projects";

/** A project as version 1 kept it. */
export type V1Record = {
  id: string;
  title?: unknown;
  files?: unknown;
  origin?: { exampleId?: unknown; files?: unknown };
  folder?: unknown;
  created?: unknown;
};

/** A name as a folder's (`Team A` → `team-a`): version 1 took any words. */
const nameOf = (text: string): string => (NAME.test(text) ? text : slugOf(text));

/**
 * **Version 1's records as the tree**: each project at `<its folder>/<its name>`, the name its example's (`starter`),
 * else its title's (`My machine` → `my-machine`), the next free one when taken (`starter-2`); its `project.json` its
 * title and the example it was cloned from (by the example's path now, `examples/basics/starter`); and its old id
 * kept as an alias of its path. Oldest first, so the first clone keeps the plain name.
 */
export function migrateV1(records: readonly V1Record[]): { entries: Entry[]; aliases: [string, string][] } {
  const taken = new Set<string>();
  const entries: Entry[] = [];
  const aliases: [string, string][] = [];
  const ordered = [...records].sort((a, b) => (typeof a.created === "number" ? a.created : 0) - (typeof b.created === "number" ? b.created : 0));
  for (const record of ordered) {
    if (typeof record.id !== "string") continue;
    const title = typeof record.title === "string" && record.title.trim() !== "" ? record.title : record.id;
    const exampleId = typeof record.origin?.exampleId === "string" ? record.origin.exampleId : undefined;
    const example = exampleId === undefined ? undefined : (LEGACY_EXAMPLE_IDS[exampleId] ?? exampleId);
    const folder = segmentsOf(typeof record.folder === "string" ? record.folder : "")
      .map(nameOf)
      .slice(0, 6)
      .join("/");
    const name = slugOf(example === undefined ? title : example.slice(example.lastIndexOf("/") + 1));
    const path = freePath(folder, name, (candidate) => taken.has(candidate));
    taken.add(path);
    const files = typeof record.files === "object" && record.files !== null ? (record.files as Record<string, unknown>) : {};
    const meta: ProjectMeta = newMeta(title, example);
    entries.push({ path, kind: "project", meta, files: Object.fromEntries(Object.entries(files).filter(([, text]) => typeof text === "string")) as Record<string, string> });
    for (let at = folder; at !== ""; at = at.includes("/") ? at.slice(0, at.lastIndexOf("/")) : "") {
      if (!taken.has(at)) entries.push({ path: at, kind: "folder" });
      taken.add(at);
    }
    aliases.push([record.id, path]);
  }
  return { entries, aliases };
}

/** The upgrade: the stores made, version 1's records moved in, its store dropped. */
function upgrade(request: IDBOpenDBRequest) {
  const db = request.result;
  const transaction = request.transaction!;
  if (!db.objectStoreNames.contains(ENTRIES_STORE)) db.createObjectStore(ENTRIES_STORE, { keyPath: "path" });
  if (!db.objectStoreNames.contains(ALIASES_STORE)) db.createObjectStore(ALIASES_STORE, { keyPath: "id" });
  if (!db.objectStoreNames.contains(V1_STORE)) return;
  const old = transaction.objectStore(V1_STORE).getAll();
  old.onsuccess = () => {
    const { entries, aliases } = migrateV1(old.result as V1Record[]);
    for (const entry of entries) transaction.objectStore(ENTRIES_STORE).put(entry);
    for (const [id, path] of aliases) transaction.objectStore(ALIASES_STORE).put({ id, path });
    db.deleteObjectStore(V1_STORE);
  };
}

/** My projects' storage in IndexedDB (`factory`: the browser's, or a test's). */
export function indexedDbBackend(factory: IDBFactory = indexedDB): ProjectSpaceBackend {
  let opened: Promise<IDBDatabase> | null = null;
  const database = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(PROJECTS_DATABASE, DATABASE_VERSION);
      request.onupgradeneeded = () => upgrade(request);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));

  return entriesBackend(async <T,>(operation: EntriesOperation<T>): Promise<T> => {
    const db = await database();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction([ENTRIES_STORE, ALIASES_STORE], "readwrite");
      const entries = transaction.objectStore(ENTRIES_STORE);
      const aliases = transaction.objectStore(ALIASES_STORE);
      const readEntries = entries.getAll();
      const readAliases = aliases.getAll();
      let result: T;
      readAliases.onsuccess = () => {
        const state: EntriesState = {
          entries: new Map((readEntries.result as Entry[]).map((entry) => [entry.path, entry])),
          aliases: new Map((readAliases.result as { id: string; path: string }[]).map(({ id, path }) => [id, path])),
        };
        const outcome = operation(state);
        result = outcome.result;
        const change: Partial<EntriesChange> = outcome.change ?? {};
        for (const path of change.remove ?? []) entries.delete(path);
        for (const entry of change.put ?? []) entries.put(entry);
        for (const id of change.removeAliases ?? []) aliases.delete(id);
        for (const [id, path] of change.putAliases ?? []) aliases.put({ id, path });
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  });
}
