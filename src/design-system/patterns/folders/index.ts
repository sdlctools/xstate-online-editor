/**
 * **The Folders patterns' public surface** — a reader's own nested folders:
 * the model and its reads (`folderTree.ts`), the tree, the picker, a
 * folder's actions, and the dialogs that create, rename, move and delete one.
 * A screen imports this section from here and nowhere deeper. The reference
 * is `docs/design/sections/patterns/folders.md`.
 */
export * from "./FolderTree";
export * from "./FolderPicker";
export * from "./FolderActions";
export * from "./FolderNameDialog";
export * from "./FolderMoveDialog";
export * from "./FolderDeleteDialog";
// The model: a folder is an id, a name and a parent; the reads over a list of them.
export {
  flattenFolders,
  folderChildren,
  folderForest,
  folderPath,
  folderSubtree,
  recordsInFolder,
  type FiledRecord,
  type FlattenedFolder,
  type FolderBranch,
  type FolderNode,
} from "./folderTree";
