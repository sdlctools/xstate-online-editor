/**
 * **My projects, wired**: the place's store (`projectSpace.ts`) over IndexedDB in the browser (`idbBackend.ts`), memory
 * where there is none (jsdom). The shell's sidebar and Runtime v2 both read it through these functions, and it is made
 * when first read; a test starts each case on a fresh one (`resetMyProjects`, from `src/test/setup.ts`).
 */
import { indexedDbBackend } from "./idbBackend";
import { ProjectSpace, type SpaceSnapshot } from "./projectSpace";
import { memorySpaceBackend, type ProjectSpaceBackend } from "./spaceBackend";

const defaultBackend = (): ProjectSpaceBackend => (typeof indexedDB === "undefined" ? memorySpaceBackend() : indexedDbBackend());

/** Made when first asked for, so it loads only once something reads it. */
let space: ProjectSpace | null = null;
let backendOfNext: ProjectSpaceBackend | null = null;

/** The store, as it is now (a test may have replaced it). */
export const myProjectsSpace = (): ProjectSpace => (space ??= new ProjectSpace(backendOfNext ?? defaultBackend()));

/** For `useSyncExternalStore`: My projects as they are now, and their changes. */
export const subscribeMyProjects = (listener: () => void) => myProjectsSpace().subscribe(listener);
export const myProjectsSnapshot = (): SpaceSnapshot => myProjectsSpace().snapshot();

/** Start again over `backend` (the tests': each case starts with no project). The store is made when next asked for. */
export function resetMyProjects(backend: ProjectSpaceBackend = memorySpaceBackend()) {
  space = null;
  backendOfNext = backend;
}
