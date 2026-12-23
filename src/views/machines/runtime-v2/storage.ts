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

/** The values each project was last started with (Input, `../input/`), by its place and path (`local:team/job`). */
export const INPUT_STORAGE_KEY = "xstate-online-editor.runtime-v2.input";

function readInputs(): Record<string, unknown> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(INPUT_STORAGE_KEY) ?? "{}");
    return typeof all === "object" && all !== null && !Array.isArray(all) ? (all as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The project's values, `null` when it has none. */
export function readInput(project: string): { value: unknown } | null {
  const all = readInputs();
  return Object.hasOwn(all, project) ? { value: all[project] } : null;
}

/** The project's values kept, or (`null`) forgotten. */
export function storeInput(project: string, values: { value: unknown } | null) {
  const { [project]: _, ...rest } = readInputs();
  const all = values === null ? rest : { ...rest, [project]: values.value };
  try {
    if (Object.keys(all).length === 0) localStorage.removeItem(INPUT_STORAGE_KEY);
    else localStorage.setItem(INPUT_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable: they are still held for this visit.
  }
}
