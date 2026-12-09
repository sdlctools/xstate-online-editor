import type { ReactNode } from "react";

import type { TreeNode } from "../../trees";
import { folderForest, type FolderBranch, type FolderNode } from "../folderTree";

/**
 * The top-level row's node id — "everything", the `null` folder. No folder
 * may have this id (an app's ids — a UUID, a prefix of its own — never are).
 */
export const FOLDER_TREE_ROOT = "folders-root";

export type FolderTreeNodeOptions = {
  /** A figure beside each folder, by folder id. */
  counts?: Readonly<Record<string, number>>;
  /** Each folder's icon. */
  icon?: ReactNode;
  /** What a folder with no name reads as ("Untitled folder"). */
  untitled: string;
};

/**
 * **A folder list as tree nodes**: each folder under its parent, name-sorted
 * at every level, a folder with sub-folders a branch, one without a leaf, all
 * of them selectable (`folderForest` — a missing parent reads as the top
 * level, a cycle is cut, so a half-broken list still shows every folder once).
 */
export const folderTreeNodes = (folders: readonly FolderNode[], { counts, icon, untitled }: FolderTreeNodeOptions): TreeNode[] => {
  const nodeOf = ({ folder, children }: FolderBranch): TreeNode => ({
    id: folder.id,
    label: folder.name === "" ? untitled : folder.name,
    dir: "auto",
    selectable: true,
    icon,
    secondary: counts?.[folder.id],
    ...(children.length > 0 && { children: children.map(nodeOf) }),
  });
  return folderForest(folders).map(nodeOf);
};
