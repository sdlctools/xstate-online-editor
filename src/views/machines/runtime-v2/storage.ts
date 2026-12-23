/**
 * What Runtime v2 keeps in `localStorage` — **its own key**, apart from the Playground's and Runtime v1's: the
 * snapshot saved here (the Snapshot tab), whichever project is open. The projects themselves are in IndexedDB
 * (`../projects/projectStore.ts`).
 */
export const SNAPSHOT_STORAGE_KEY = "xstate-online-editor.runtime-v2.snapshot";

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

/** The values each project was last started with (Start with…, `../start/`), by its place and path (`local:team/job`). */
export const START_STORAGE_KEY = "xstate-online-editor.runtime-v2.start";

function readStarts(): Record<string, unknown> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(START_STORAGE_KEY) ?? "{}");
    return typeof all === "object" && all !== null && !Array.isArray(all) ? (all as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The project's values, `null` when it has none. */
export function readStart(project: string): { value: unknown } | null {
  const all = readStarts();
  return Object.hasOwn(all, project) ? { value: all[project] } : null;
}

/** The project's values kept, or (`null`) forgotten. */
export function storeStart(project: string, values: { value: unknown } | null) {
  const { [project]: _, ...rest } = readStarts();
  const all = values === null ? rest : { ...rest, [project]: values.value };
  try {
    if (Object.keys(all).length === 0) localStorage.removeItem(START_STORAGE_KEY);
    else localStorage.setItem(START_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable: they are still held for this visit.
  }
}
