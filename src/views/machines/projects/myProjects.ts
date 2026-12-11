/**
 * **The app's one project store**, wired: IndexedDB in the browser (`idbBackend.ts`), memory where there is none
 * (jsdom), and the saved code from before projects carried over when it first loads (`migration.ts`). The shell's
 * sidebar and Runtime v2 both read it through these functions, and it is made when first read; a test starts each
 * case on a fresh one (`resetProjectStore`, from `src/test/setup.ts`).
 */
import i18n from "../../../i18n";
import { indexedDbBackend } from "./idbBackend";
import { migrateSavedCode } from "./migration";
import type { ProjectFiles } from "./projectFiles";
import { memoryBackend, ProjectStore, type ProjectBackend, type StoredProject } from "./projectStore";
import { SHIPPED_PROJECTS } from "./shipped";

/** The shipped one-file examples' files, to know the saved code for one of them untouched (fetched only then). */
const shippedOneFileExamples = async (): Promise<readonly ProjectFiles[]> => {
  const loaded = await Promise.all(SHIPPED_PROJECTS.filter((project) => project.files.length === 1 && project.group !== "settle").map((project) => project.load()));
  return loaded.filter((files) => files !== null);
};

const defaultBackend = (): ProjectBackend => (typeof indexedDB === "undefined" ? memoryBackend() : indexedDbBackend());

const storeOver = (backend: ProjectBackend) =>
  new ProjectStore(backend, async (made) => {
    await migrateSavedCode(made, i18n.t("machines.projects.migratedTitle"), shippedOneFileExamples);
  });

/** Made when first asked for, so it loads (and migrates) only once something reads it. */
let store: ProjectStore | null = null;
let backendOfNext: ProjectBackend | null = null;

/** The store, as it is now (a test may have replaced it). */
export const projectStore = (): ProjectStore => (store ??= storeOver(backendOfNext ?? defaultBackend()));

/** For `useSyncExternalStore`: every reader's project list, and its changes. */
export const subscribeMyProjects = (listener: () => void) => projectStore().subscribe(listener);
export const myProjects = (): readonly StoredProject[] => projectStore().list();

/**
 * Start again over `backend` (the tests': each case starts with no project and nothing migrated yet). The store is
 * made when next asked for, so a case's own `localStorage` is in place by then.
 */
export function resetProjectStore(backend: ProjectBackend = memoryBackend()) {
  store = null;
  backendOfNext = backend;
}
