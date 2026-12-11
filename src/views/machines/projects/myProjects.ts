/**
 * **The app's one project store**, wired: IndexedDB in the browser (`idbBackend.ts`), memory where there is none
 * (jsdom). The shell's
 * sidebar and Runtime v2 both read it through these functions, and it is made when first read; a test starts each
 * case on a fresh one (`resetProjectStore`, from `src/test/setup.ts`).
 */
import { indexedDbBackend } from "./idbBackend";
import { memoryBackend, ProjectStore, type ProjectBackend, type StoredProject } from "./projectStore";

const defaultBackend = (): ProjectBackend => (typeof indexedDB === "undefined" ? memoryBackend() : indexedDbBackend());

/** Made when first asked for, so it loads only once something reads it. */
let store: ProjectStore | null = null;
let backendOfNext: ProjectBackend | null = null;

/** The store, as it is now (a test may have replaced it). */
export const projectStore = (): ProjectStore => (store ??= new ProjectStore(backendOfNext ?? defaultBackend()));

/** For `useSyncExternalStore`: every reader's project list, and its changes. */
export const subscribeMyProjects = (listener: () => void) => projectStore().subscribe(listener);
export const myProjects = (): readonly StoredProject[] => projectStore().list();

/**
 * Start again over `backend` (the tests': each case starts with no project). The store is made when next asked
 * for.
 */
export function resetProjectStore(backend: ProjectBackend = memoryBackend()) {
  store = null;
  backendOfNext = backend;
}
