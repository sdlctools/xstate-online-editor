/**
 * **The Local folder: whether it is on, and its store** (`.claude/rules/local-folder.md`) — the projects of a folder
 * on disk, read and saved through the dev server, beside My projects (IndexedDB).
 *
 * - **On only under `yarn local`** (`vite --mode local-folder`, which reads `.env.local-folder`:
 *   `VITE_XSTATE_EDITOR_LOCAL=1`), never in plain `yarn dev`, never in a build: `import.meta.env.DEV` is the literal
 *   `false` there, so {@link LOCAL_FOLDER_ENABLED} is, and the `import()` of the store below is dropped with its
 *   chunk — the online version is front only, IndexedDB alone (`localFolderStaysOut` in the plugin fails a build that
 *   has it). The one switch the app reads; `plugins/localProjectsStorage.ts` reads the same variable on the server's.
 * - **This module is what the rest of the app imports**: the switch, the types, and the store once its chunk
 *   (`localFolderStore.ts`, which knows the server's address) has loaded. The sidebar (`navBranches.ts`), the machine
 *   detector (`machineFiles.ts`) and the page (`useOpenProject.ts`) subscribe here; until the store is in, the
 *   snapshot says it is loading; with the switch off it is `null`, and nothing about the Local folder shows.
 * - **A test turns it on** by handing it a store of its own (`resetLocalFolder(fake)`, `src/test/fakeLocalFolder.ts`);
 *   `src/test/setup.ts` turns it off again after each case.
 */
import type { ProjectSpace, SpaceSnapshot } from "./projectSpace";

/** Is the Local folder in this app: `yarn local`'s dev server, and nothing else. */
export const LOCAL_FOLDER_ENABLED: boolean = import.meta.env.DEV && import.meta.env.VITE_XSTATE_EDITOR_LOCAL === "1";

/** The command that runs it — what the reader is told when nothing answers. */
export const LOCAL_FOLDER_COMMAND = "yarn local";

/** The Local folder's store: a place's (`projectSpace.ts`), over the dev server's handler. */
export type LocalProjectsStore = ProjectSpace;
/** What the Local folder is now. */
export type LocalFolderSnapshot = SpaceSnapshot;

let store: LocalProjectsStore | null = null;
let loading = false;
let unsubscribeStore: (() => void) | null = null;
const listeners = new Set<() => void>();
/** The store's snapshot while its chunk loads. */
const LOADING: LocalFolderSnapshot = { folders: [], projects: [], dir: undefined, connection: "loading", problem: undefined };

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
