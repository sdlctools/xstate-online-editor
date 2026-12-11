/**
 * What the tabbed Playground keeps in the browser — **the Playground's own keys**, on purpose: both pages open on
 * the same machine and see the same saved snapshot, and the app keeps nothing new. Written as literals (not imported
 * from the Playground's screen, which would pull it into this chunk); a test holds them equal to the Playground's.
 */
export const CODE_STORAGE_KEY = "xstate-online-editor.playground.code";
export const SNAPSHOT_STORAGE_KEY = "xstate-online-editor.playground.snapshot";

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
