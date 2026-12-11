/**
 * **The code saved before there were projects**, carried over once. Runtime v2 used to keep the editor's one module
 * in `localStorage` (`app.machines.runtime-v2.code`, written whenever the code compiled, an example loaded included).
 * The first time the project store loads, that code — unless it is a shipped example as it was, untouched — becomes
 * a project of its own under My projects, "Saved code (from before projects)", its one file `main.ts`, and its
 * origin that same code (so Reset changes brings it back, not an example). The old key is left as it is; a flag,
 * `app.machines.projects.migrated`, says it was done, imported or not.
 */
import { ENTRY_FILE, type ProjectFiles } from "./projectFiles";
import type { ProjectStore, StoredProject } from "./projectStore";

/** Runtime v2's saved code before projects: read, never written or removed. */
export const LEGACY_CODE_STORAGE_KEY = "app.machines.runtime-v2.code";
/** Set once the saved code has been looked at (`"1"`). */
export const MIGRATED_STORAGE_KEY = "app.machines.projects.migrated";

/** A text's length and its FNV-1a hash (32 bits, hex): enough to know a text again without keeping it. */
export function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${text.length}:${hash.toString(16).padStart(8, "0")}`;
}

/**
 * The shipped examples' code as it was before they were projects, each one module: Runtime v2's and Runtime v1's
 * drafts (since split into files). Their fingerprints only; the starter and the orchestrator are compared with their
 * `main.ts`, which is still that text.
 */
export const OLD_DRAFT_FINGERPRINTS: ReadonlySet<string> = new Set(["42402:698cc6e5", "20826:3bf8b55e"]);

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/**
 * Carry the saved code over into `store`, once: `null` when there was nothing to carry (no saved code, a shipped
 * example's code untouched — `shipped`, each one-file example's `main.ts` — or already done), else the new project.
 * `title` is its name in the reader's words.
 */
export async function migrateSavedCode(store: ProjectStore, title: string, shipped: () => Promise<readonly ProjectFiles[]>): Promise<StoredProject | null> {
  if (read(MIGRATED_STORAGE_KEY) !== null) return null;
  const code = read(LEGACY_CODE_STORAGE_KEY);
  const done = () => {
    try {
      localStorage.setItem(MIGRATED_STORAGE_KEY, "1");
    } catch {
      // Storage unavailable: nothing was there to carry either.
    }
  };
  if (code === null || code.trim() === "" || OLD_DRAFT_FINGERPRINTS.has(fingerprint(code))) {
    done();
    return null;
  }
  const untouched = (await shipped()).some((files) => Object.keys(files).length === 1 && files[ENTRY_FILE] === code);
  done();
  if (untouched) return null;
  const files = { [ENTRY_FILE]: code };
  return store.create({ title, files, origin: { exampleId: null, files } });
}
