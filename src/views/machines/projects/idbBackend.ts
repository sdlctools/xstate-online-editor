/**
 * **My projects in IndexedDB**: the browser's backend of the project store (`projectStore.ts`), a small wrapper of
 * its own (no library): one database, `xstate-online-editor`, one object store, `projects`, keyed by the project's `id`, each
 * record a `StoredProject` as it is. Each call is one transaction; read-write transactions on one store run in the
 * order they were made, so an autosave and a rename right after it land in that order.
 *
 * Not covered by the tests (jsdom has no IndexedDB and `fake-indexeddb` isn't installed): they run the store over
 * `memoryBackend`, the same interface. Checked by hand in a browser.
 */
import type { ProjectBackend, StoredProject } from "./projectStore";

export const PROJECTS_DATABASE = "xstate-online-editor";
export const PROJECTS_OBJECT_STORE = "projects";

export function indexedDbBackend(factory: IDBFactory = indexedDB): ProjectBackend {
  let opened: Promise<IDBDatabase> | null = null;
  const database = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(PROJECTS_DATABASE, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(PROJECTS_OBJECT_STORE)) request.result.createObjectStore(PROJECTS_OBJECT_STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }));

  /** One request in a transaction of its own, answered once the transaction is complete. */
  const run = async <T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await database();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(PROJECTS_OBJECT_STORE, mode);
      const request = ask(transaction.objectStore(PROJECTS_OBJECT_STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  };

  return {
    list: () => run("readonly", (store) => store.getAll() as IDBRequest<StoredProject[]>),
    put: async (project) => {
      await run("readwrite", (store) => store.put(project));
    },
    remove: async (id) => {
      await run("readwrite", (store) => store.delete(id));
    },
  };
}
