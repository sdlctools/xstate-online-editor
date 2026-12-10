/**
 * What Runtime v2 keeps in the browser — **its own keys**, apart from the Playground's and Runtime v1's: the draft
 * the user edits here is neither page's machine, and a snapshot saved here is this page's.
 */
export const CODE_STORAGE_KEY = "app.machines.runtime-v2.code";
export const SNAPSHOT_STORAGE_KEY = "app.machines.runtime-v2.snapshot";

export function readCode(fallback: string): string {
  try {
    return localStorage.getItem(CODE_STORAGE_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

export function storeCode(code: string) {
  try {
    localStorage.setItem(CODE_STORAGE_KEY, code);
  } catch {
    // Storage unavailable: the code lives as long as the page.
  }
}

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
