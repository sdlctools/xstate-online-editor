/**
 * **The Local folder: whether it is on, and its store** (`.claude/rules/local-folder.md`) — the projects of a folder
 * on disk, read and saved through the dev server, beside My projects (IndexedDB).
 *
 * - **On only under `yarn local`** (`vite --mode local-folder`, which reads `.env.local-folder`:
 *   `VITE_AGENTIC_STATE_LOCAL=1`), never in plain `yarn dev`, never in a build: `import.meta.env.DEV` is the literal
 *   `false` there, so {@link LOCAL_FOLDER_ENABLED} is, and the `import()` of the store below is dropped with its
 *   chunk — the online version is front only, IndexedDB alone (`localFolderStaysOut` in the plugin fails a build that
 *   has it). The one switch the app reads; `plugins/localProjectsStorage.ts` reads the same variable on the server's.
 * - **This module is what the rest of the app imports**: the switch, the types, and the store once its chunk
 *   (`localFolderStore.ts`, which knows the server's address) has loaded. The sidebar (`navBranches.ts`), the machine
 *   detector (`machineFiles.ts`) and the page (`useOpenProject.ts`) subscribe here; until the store is in, the
 *   snapshot says it is loading; with the switch off it is `null`, and nothing about the Local folder shows.
 * - **A test turns it on** by handing it a store of its own (`resetLocalFolder(fake)`, `src/test/fakeLocalStore.ts`);
 *   `src/test/setup.ts` turns it off again after each case.
 */
import type { ProjectRecord, ProjectsStore } from "./projectStore";

/** Is the Local folder in this app: `yarn local`'s dev server, and nothing else. */
export const LOCAL_FOLDER_ENABLED: boolean = import.meta.env.DEV && import.meta.env.VITE_AGENTIC_STATE_LOCAL === "1";

/** The command that runs it — what the reader is told when nothing answers. */
export const LOCAL_FOLDER_COMMAND = "yarn local";

/** A project of the Local folder: a folder of it, its id the folder's name. */
export type LocalProject = ProjectRecord & {
  /** Counts the times its files (or title) were found changed on disk by someone else: the page reloads them then. */
  diskRevision: number;
};

/**
 * Whether the dev server answers: `loading` until it first has, `ok`, `down` (nothing answers: the server stopped),
 * `refused` (it answered no to the list itself).
 */
export type LocalConnection = "loading" | "ok" | "down" | "refused";

/** What the Local folder is now: a new object after each change (`useSyncExternalStore`'s snapshot). */
export type LocalFolderSnapshot = {
  projects: readonly LocalProject[];
  /** The folder on disk, as the server names it; `undefined` until it has answered. */
  dir: string | undefined;
  connection: LocalConnection;
  /** Why the last write was refused or not made (the server's words, English), until one is made. */
  problem: string | undefined;
};

/** The Local folder's store: a project store ({@link ProjectsStore}), and what only a folder on a server has. */
export interface LocalProjectsStore extends ProjectsStore<LocalProject> {
  snapshot(): LocalFolderSnapshot;
  /** Every project read again from disk (Retry, after the server came back). */
  refresh(): Promise<void>;
  /** One project read again from disk (it changed there): taken when it differs from what the store last wrote. */
  reloadProject(id: string): Promise<void>;
}

let store: LocalProjectsStore | null = null;
let loading = false;
let unsubscribeStore: (() => void) | null = null;
const listeners = new Set<() => void>();
/** The store's snapshot while its chunk loads. */
const LOADING: LocalFolderSnapshot = { projects: [], dir: undefined, connection: "loading", problem: undefined };

const emit = () => {
  for (const listener of listeners) listener();
};

function install(next: LocalProjectsStore | null) {
  unsubscribeStore?.();
  unsubscribeStore = null;
  store = next;
  if (next !== null) unsubscribeStore = next.subscribe(emit);
  emit();
}

/** Under `yarn local`, the store's chunk loaded (once) and the store made. Nothing otherwise, and nothing in a build. */
function start() {
  if (LOCAL_FOLDER_ENABLED && store === null && !loading) {
    loading = true;
    void import("./localFolderStore").then(({ createLocalFolderStore }) => {
      if (store === null) install(createLocalFolderStore());
    });
  }
}

/** Is the Local folder shown: under `yarn local`, or a test's store in. */
export const localFolderOn = (): boolean => LOCAL_FOLDER_ENABLED || store !== null;

/** The store, once in (`null` while its chunk loads, and when the Local folder is off). */
export const localStore = (): LocalProjectsStore | null => {
  start();
  return store;
};

/** For `useSyncExternalStore`: the Local folder as it is now, and its changes. The first reader starts it. */
export function subscribeLocalFolder(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

/** The Local folder now: `null` when it is off (no folder, no route, no choice on Clone). */
export const localFolderSnapshot = (): LocalFolderSnapshot | null => (store !== null ? store.snapshot() : LOCAL_FOLDER_ENABLED ? LOADING : null);

/** Start again over `next` (a test's store turns the Local folder on; `null`, the default, turns it back off). */
export function resetLocalFolder(next: LocalProjectsStore | null = null) {
  loading = false;
  install(next);
}
