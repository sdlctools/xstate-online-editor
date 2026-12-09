import type { FolderNode } from "../patterns/folders";

/*
  Made-up folders for the folders patterns' demos and tests — a reader's own
  tree of documents. The patterns know no record, so neither does this.
*/

const folder = (id: string, name: string, parentId: string | null = null): FolderNode => ({ id, name, parentId });

/** Three levels, out of order — the patterns sort them by name under their parents. */
export const DEMO_FOLDERS: readonly FolderNode[] = [
  folder("clients", "Clients", "work"),
  folder("work", "Work"),
  folder("acme", "Acme", "clients"),
  folder("zenith", "Zenith", "clients"),
  folder("personal", "Personal"),
  folder("archive", "Archive", "work"),
  folder("empty", "An empty folder"),
];

/** What is filed in each, by folder id. */
export const DEMO_FOLDER_COUNTS: Readonly<Record<string, number>> = {
  work: 3,
  clients: 2,
  acme: 20,
  zenith: 8,
  archive: 6,
  personal: 8,
  empty: 0,
};

/** Everything, the top-level row's count. */
export const DEMO_FOLDER_TOTAL = 47;

/** Clients and what is under it (Acme, Zenith) — what a move of Clients leaves out. */
export const DEMO_CLIENTS_SUBTREE = ["clients", "acme", "zenith"];

/** A half-broken list: a parent that is not there, and a two-folder cycle. */
export const DEMO_BROKEN_FOLDERS: readonly FolderNode[] = [
  folder("orphan", "Orphan", "missing"),
  folder("loop-a", "Loop A", "loop-b"),
  folder("loop-b", "Loop B", "loop-a"),
];

/** A folder with no name — the patterns show their `untitled` label for it. */
export const DEMO_UNTITLED_FOLDERS: readonly FolderNode[] = [...DEMO_FOLDERS, folder("unnamed", "")];

export const DEMO_LONG_FOLDERS: readonly FolderNode[] = [
  folder("long", "A folder whose name is far too long to fit on one line of a narrow panel"),
  folder("long-child", "And one inside it with an equally long and unwieldy name", "long"),
];

export const DEMO_HEBREW_FOLDERS: readonly FolderNode[] = [
  folder("he-work", "עבודה"),
  folder("he-clients", "לקוחות", "he-work"),
  folder("he-personal", "אישי"),
];

/** `count` top-level folders of ten sub-folders each. */
export const demoManyFolders = (count: number): FolderNode[] =>
  Array.from({ length: count }, (_, index) => [
    folder(`f${index}`, `Folder ${String(index + 1).padStart(3, "0")}`),
    ...Array.from({ length: 10 }, (_, sub) => folder(`f${index}-${sub}`, `Sub-folder ${sub + 1}`, `f${index}`)),
  ]).flat();
