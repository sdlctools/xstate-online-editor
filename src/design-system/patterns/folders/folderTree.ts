/**
 * **The nested-folder model** — what a folder is to the folders patterns, and
 * the reads over a list of them. Pure: no store, no record; an app keeps its
 * folders where it likes and hands the list in.
 *
 * A folder carries only an id, a name and a parent. What is filed in it is
 * the app's: its records name a folder by id (`{ folderId: string | null }`,
 * {@link FiledRecord}), so a folder has no `children` array — its children are
 * derivable from the list, and a second copy of them could fall out of step.
 *
 * Nesting is `parentId: string | null` — `null` is the top level. Two rules
 * every helper here applies:
 *
 * - **A `parentId` that does not resolve is treated as `null`.** A
 *   hand-edited or half-deleted store can name a parent that is not there; a
 *   folder whose parent is gone still belongs somewhere, so it reads as top
 *   level rather than vanishing from every list.
 * - **A cycle is a fact about the data, not an error.** A hand-edited
 *   `a → b → a` would send a naive walk round for ever. Every walk here carries
 *   a visited set and stops: {@link folderPath} cuts the chain where the loop
 *   closes, {@link folderSubtree} adds nothing twice. The write side (a move)
 *   should refuse a folder's own subtree ({@link folderSubtree}), so these
 *   reads are defence in depth.
 */

/** One folder in a nested tree. An app's own folder may carry more (dates, a colour); the helpers keep it whole. */
export type FolderNode = {
  /** Stable for the life of the folder, and what a filed record names. */
  id: string;
  /** The reader's own name for the folder — not unique (ids are), and may be empty (the patterns show an "untitled" label). */
  name: string;
  /** The parent folder's id, or `null` for the top level. */
  parentId: string | null;
};

/** Anything filed under a folder — the join a folder's contents are read by. `null` is unfiled. */
export type FiledRecord = { folderId: string | null };

/** One folder in a flat list of the tree, at its depth below the top level. */
export type FlattenedFolder<F extends FolderNode = FolderNode> = {
  folder: F;
  /** 0 at the top level, 1 under a top-level folder, and so on. */
  depth: number;
};

/** The parent a folder is filed under, resolved: a parent that is not there is the top level, and a folder is never its own parent. */
const resolvedParentOf = (folders: readonly FolderNode[], folder: FolderNode): string | null =>
  folder.parentId !== null && folder.parentId !== folder.id && folders.some((candidate) => candidate.id === folder.parentId)
    ? folder.parentId
    : null;

/**
 * **A folder's direct children, by name** — what drilling in shows, and what
 * the tree and the picker nest by. A folder whose parent does not resolve is
 * a child of `null`, so a half-broken list still shows every folder.
 * `localeCompare`, not `<`: names are a reader's words, and a Hebrew list
 * sorts in Hebrew order.
 */
export const folderChildren = <F extends FolderNode>(folders: readonly F[], parentId: string | null): F[] =>
  folders.filter((folder) => resolvedParentOf(folders, folder) === parentId).sort((a, b) => a.name.localeCompare(b.name));

/**
 * **The chain from the top level down to and including one folder** — a
 * breadcrumb. A folder whose parent does not resolve starts its own chain; a
 * cycle is cut where it closes. An unknown id is an empty chain.
 */
export const folderPath = <F extends FolderNode>(folders: readonly F[], id: string): F[] => {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const chain: F[] = [];
  const seen = new Set<string>();
  let current = byId.get(id);
  while (current !== undefined && !seen.has(current.id)) {
    seen.add(current.id);
    chain.push(current);
    current = current.parentId === null ? undefined : byId.get(current.parentId);
  }
  // Built folder first; a breadcrumb reads top down.
  return chain.reverse();
};

/**
 * **One folder and everything under it, as ids** (its own included) — what a
 * move must not go into, and what "the folder's contents" means for a delete
 * or a count.
 */
export const folderSubtree = (folders: readonly FolderNode[], id: string): Set<string> => {
  const subtree = new Set<string>([id]);
  // Breadth first, so a cycle adds nothing the second time it is reached.
  let frontier = [id];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const folder of folders) {
      if (folder.parentId !== null && !subtree.has(folder.id) && frontier.includes(folder.parentId)) {
        subtree.add(folder.id);
        next.push(folder.id);
      }
    }
    frontier = next;
  }
  return subtree;
};

/** A folder and the branches under it — one node of {@link folderForest}. */
export type FolderBranch<F extends FolderNode = FolderNode> = { folder: F; children: FolderBranch<F>[] };

/**
 * **The whole tree, nested** — the top-level folders by name, each with its
 * children by name, and so on down: what a tree view draws. **Every folder
 * appears once**: a folder caught in a cycle (whose chain never reaches the
 * top level) is set at the top level, the cycle cut below it, after the
 * folders that do reach it.
 */
export const folderForest = <F extends FolderNode>(folders: readonly F[]): FolderBranch<F>[] => {
  const seen = new Set<string>();
  const branch = (folder: F): FolderBranch<F> => {
    seen.add(folder.id);
    return { folder, children: walk(folder.id) };
  };
  const walk = (parentId: string | null): FolderBranch<F>[] =>
    // A seen child is the folder a cycle was entered on: cut there.
    folderChildren(folders, parentId)
      .filter((folder) => !seen.has(folder.id))
      .map(branch);
  const forest = walk(null);
  // What a cycle hid from the top level: each loop entered at its first folder by name.
  for (const folder of [...folders].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!seen.has(folder.id)) forest.push(branch(folder));
  }
  return forest;
};

/**
 * **The whole tree as one list**, parents before children, each with its
 * depth — what a picker shows indented. The order and the cuts are
 * {@link folderForest}'s: name-sorted at every level, every folder once.
 */
export const flattenFolders = <F extends FolderNode>(folders: readonly F[]): FlattenedFolder<F>[] => {
  const flat: FlattenedFolder<F>[] = [];
  const add = (branches: readonly FolderBranch<F>[], depth: number) => {
    for (const { folder, children } of branches) {
      flat.push({ folder, depth });
      add(children, depth + 1);
    }
  };
  add(folderForest(folders), 0);
  return flat;
};

/**
 * **The records under a folder** — in it and in every folder beneath, in the
 * order given. A record that names a folder no longer there is under no
 * folder of the tree.
 */
export const recordsInFolder = <R extends FiledRecord>(records: readonly R[], folders: readonly FolderNode[], id: string): R[] => {
  const subtree = folderSubtree(folders, id);
  return records.filter((record) => record.folderId !== null && subtree.has(record.folderId));
};
