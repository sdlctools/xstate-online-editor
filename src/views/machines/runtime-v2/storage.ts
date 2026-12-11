/**
 * What Runtime v2 keeps in `localStorage` — **its own key**, apart from the Playground's and Runtime v1's: the
 * snapshot saved here (the Snapshot tab), whichever project is open. The projects themselves are in IndexedDB
 * (`../projects/projectStore.ts`); the code this page kept before them, `app.machines.runtime-v2.code`, is read once
 * and carried over (`../projects/migration.ts`).
 */
export const SNAPSHOT_STORAGE_KEY = "app.machines.runtime-v2.snapshot";

/** The saved snapshot, `undefined` when none is (or storage is unavailable). */
export function readSaved(): unknown {
  try {
    const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

export function storeSaved(snapshot: unknown) {
  try {
    localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage unavailable: the snapshot is still held for this visit.
  }
}
