import { useMemo } from "react";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import Inventory2Outlined from "@mui/icons-material/Inventory2Outlined";

import type { VisibleLabel } from "../../../components/a11y";
import { TreeView, type TreeNode } from "../../trees";
import type { FolderNode } from "../folderTree";
import { FOLDER_TREE_ROOT, folderTreeNodes } from "./folderTreeNodes";

/** Every word the tree shows — the screen's `t(…)`s. */
export type FolderTreeLabels = {
  /** The tree's accessible name ("Folders"). */
  tree: string;
  /** How the tree is worked, read with it by a screen reader — "Arrow keys to move, right to open, left to close, Enter to go". */
  hint: VisibleLabel;
  /** The top-level row, the `null` folder ("All documents"). Absent, there is no such row. */
  root?: string;
  /** A folder's chevron: "Open ‹name›" / "Close ‹name›". */
  toggle: (name: string, open: boolean) => string;
  /** What a folder with no name reads as ("Untitled folder"). */
  untitled: string;
};

export type FolderTreeProps = {
  /** The reader's folders, as the app holds them. */
  folders: readonly FolderNode[];
  /** A figure beside each folder — what is filed in it — by folder id. */
  counts?: Readonly<Record<string, number>>;
  /** The top-level row's figure — everything. */
  rootCount?: number;
  /** The folder on screen; `null` is the top-level row, `undefined` none. */
  selectedId: string | null | undefined;
  onSelect: (folderId: string | null) => void;
  /** The open folders' ids. Controlled: the screen decides what opens with the folder on screen (`ancestorsOf`). */
  open: ReadonlySet<string>;
  onToggle: (folderId: string) => void;
  /** Build them once (or memoise them): the nodes are rebuilt when they change. */
  labels: FolderTreeLabels;
  /** The tree; a folder's row is `-<folder id>` (its chevron `-toggle`, its open children `-group`), the top-level row `-folders-root`. */
  testId: string;
};

const FOLDER_ICON = <FolderOutlined fontSize="small" />;

/**
 * **A reader's folders as a tree** — the `FolderNode` model
 * (`folderTree.ts`) drawn by the `TreeView` pattern. Every folder is a
 * destination — its row selects it, its chevron (or the arrow keys) opens it
 * — with an optional count, and an optional top-level row for "everything".
 *
 * Presentational: the folders, the counts, the selection and the open
 * branches arrive as props.
 */
function FolderTree({ folders, counts, rootCount, selectedId, onSelect, open, onToggle, labels, testId }: FolderTreeProps) {
  const nodes = useMemo<TreeNode[]>(() => {
    const tree = folderTreeNodes(folders, { counts, icon: FOLDER_ICON, untitled: labels.untitled });
    if (labels.root === undefined) return tree;
    return [{ id: FOLDER_TREE_ROOT, label: labels.root, icon: <Inventory2Outlined fontSize="small" />, secondary: rootCount }, ...tree];
  }, [folders, counts, rootCount, labels.root, labels.untitled]);

  return (
    <TreeView
      nodes={nodes}
      open={open}
      onToggle={onToggle}
      activeId={selectedId === null ? FOLDER_TREE_ROOT : selectedId}
      onSelect={(node) => onSelect(node.id === FOLDER_TREE_ROOT ? null : node.id)}
      toggleLabel={(node, isOpen) => labels.toggle(String(node.label), isOpen)}
      ariaLabel={labels.tree}
      hint={labels.hint}
      testId={testId}
    />
  );
}

export default FolderTree;
