import type { SvgIconComponent } from "@mui/icons-material";
import type { AppLanguage } from "../../languages";
import { localizedTextOf, type LocalizedText } from "../../lib/localizedText";
import { navBranchesSnapshot, type NavBranchData } from "./navBranches";
import { navItems, type NavHint } from "./navItems";
import { navFolders, type NavAction } from "./navFolders";

/**
 * The navigation as a tree the sidebar renders: a node per folder, holding its
 * sub-folder nodes (folders first) and then a node per screen that names it.
 * Any depth — `navFolders` in `navFolders.ts` decides.
 */
export type NavTreeNode = {
  kind: "folder" | "screen";
  /** Folder id for a folder node; the route path for a screen node. */
  id: string;
  /** i18n key. */
  labelKey: string;
  /** A data label instead of chrome — shown in the reader's language, else English (`navLabelOf`). */
  label?: LocalizedText;
  icon: SvgIconComponent;
  /** A screen's (or a folder's) tooltip and accessible description (`NavItem.hint`, `NavFolder.hint`). */
  hint?: NavHint;
  /** A folder's line of words before its contents (`NavFolder.note`). */
  note?: NavHint;
  /** The route: a screen's, or a destination folder's (a page of its own as well as a grouping). */
  to?: string;
  children?: NavTreeNode[];
  /** Carried from a single-entry folder, for the top-level fold. */
  singleEntry?: boolean;
  /** Carried from a folder pinned to the sidebar's foot (`NavFolder.pinToBottom`). */
  pinToBottom?: boolean;
  /** Carried from a folder never folded into its one screen (`NavFolder.keepFolder`). */
  keepFolder?: boolean;
  /** A screen (or a destination folder) whose link carries the address's query along (`NavItem.keepSearch`). */
  keepSearch?: boolean;
  /** A folder's actions, in a ⋮ menu beside its row (`NavFolder.actions`). */
  actions?: readonly NavAction[];
};

/** A screen's route as its link goes there: with the address's query (`search`, `?tab=graph`) when it keeps it. */
export const linkTo = (node: Pick<NavTreeNode, "to" | "keepSearch">, search: string): string => `${node.to ?? ""}${node.keepSearch ? search : ""}`;

/** A screen somewhere under a folder, with the sub-folders on the way to it (outermost first). */
export type NavScreenUnder = { screen: NavTreeNode; trail: readonly NavTreeNode[] };

/** Every screen under `node`, in the tree's order — what a collapsed sidebar lists for a folder. */
export const screensUnder = (node: NavTreeNode, trail: readonly NavTreeNode[] = []): NavScreenUnder[] =>
  (node.children ?? []).flatMap((child) =>
    child.kind === "screen" ? [{ screen: child, trail }] : screensUnder(child, [...trail, child]),
  );

/**
 * What the builder needs of a folder and of a screen. Structural, and generic
 * in the id, so a test fixture can nest ids of its own.
 */
type FolderLike<Id extends string> = {
  id: Id;
  labelKey: string;
  label?: LocalizedText;
  icon: SvgIconComponent;
  /** A destination folder's route. */
  to?: string;
  keepSearch?: boolean;
  children?: readonly FolderLike<Id>[];
  singleEntry?: boolean;
  pinToBottom?: boolean;
  keepFolder?: boolean;
  hint?: NavHint;
  note?: NavHint;
  actions?: readonly NavAction[];
};

type ScreenLike = { to: string; labelKey: string; label?: LocalizedText; icon: SvgIconComponent; hint?: NavHint; keepSearch?: boolean };

/**
 * Pure builder — folders in, tree out, with sub-folders ordered before the
 * screens of the same folder at every level.
 */
export const buildNavTree = <Id extends string>(
  folders: readonly FolderLike<Id>[],
  screensOf: (folder: Id) => readonly ScreenLike[],
): NavTreeNode[] =>
  folders.map((folder) => ({
    kind: "folder",
    id: folder.id,
    labelKey: folder.labelKey,
    ...(folder.label !== undefined ? { label: folder.label } : {}),
    icon: folder.icon,
    ...(folder.to !== undefined ? { to: folder.to } : {}),
    ...(folder.keepSearch ? { keepSearch: true } : {}),
    ...(folder.singleEntry ? { singleEntry: true } : {}),
    ...(folder.pinToBottom ? { pinToBottom: true } : {}),
    ...(folder.keepFolder ? { keepFolder: true } : {}),
    ...(folder.hint !== undefined ? { hint: folder.hint } : {}),
    ...(folder.note !== undefined ? { note: folder.note } : {}),
    ...(folder.actions !== undefined && folder.actions.length > 0 ? { actions: folder.actions } : {}),
    children: [
      ...buildNavTree(folder.children ?? [], screensOf),
      ...screensOf(folder.id).map((item) => ({
        kind: "screen" as const,
        id: item.to,
        labelKey: item.labelKey,
        ...(item.label !== undefined ? { label: item.label } : {}),
        icon: item.icon,
        ...(item.hint !== undefined ? { hint: item.hint } : {}),
        to: item.to,
        ...(item.keepSearch ? { keepSearch: true } : {}),
      })),
    ],
  }));

/**
 * Fold a redundant sub-folder into its one screen: a folder holding one
 * screen and nothing else is a second click and a second copy of the name.
 * The rule is exactly "one child, and it is a screen", unless the folder is
 * marked `keepFolder` or is a destination of its own (`to`). Applied **below the top level only**; the top level is
 * folded by `foldSingleEntryFolders` alone, so every level is folded by
 * exactly one of the two.
 */
const collapseLeafCategory = (node: NavTreeNode): NavTreeNode => {
  if (node.kind !== "folder") return node;
  const children = (node.children ?? []).map(collapseLeafCategory);
  return children.length === 1 && children[0].kind === "screen" && !node.keepFolder && node.to === undefined
    ? children[0]
    : { ...node, children };
};

/** The built tree with every redundant sub-folder folded away. */
export const collapseLeafCategories = (tree: NavTreeNode[]): NavTreeNode[] =>
  tree.map((folder) =>
    folder.kind === "folder"
      ? { ...folder, children: (folder.children ?? []).map(collapseLeafCategory) }
      : folder,
  );

/**
 * Fold a **single-entry** top-level folder into its one screen, under the
 * folder's own name and icon: one clickable row navigating to the screen's
 * route. A `singleEntry` folder of any other shape (two screens, or a
 * sub-folder) stays a folder and the flag sits inert.
 */
export const foldSingleEntryFolders = (tree: NavTreeNode[]): NavTreeNode[] =>
  tree.map((node) => {
    if (node.kind !== "folder" || !node.singleEntry) return node;
    const [only] = node.children ?? [];
    return node.children?.length === 1 && only.kind === "screen" && only.to !== undefined
      ? {
          kind: "screen",
          id: only.to,
          labelKey: node.labelKey,
          ...(node.label !== undefined ? { label: node.label } : {}),
          icon: node.icon,
          to: only.to,
          ...(only.keepSearch ? { keepSearch: true } : {}),
        }
      : node;
  });

/**
 * Build the tree fresh from the registries. Cheap — a few dozen nodes. `data` is what the branches made from data
 * are made of (`navBranches.ts`; by default, as it is now): the sidebar passes the snapshot it subscribed to.
 */
export const navTree = (data: NavBranchData = navBranchesSnapshot()): NavTreeNode[] => {
  const items = navItems(data);
  return collapseLeafCategories(foldSingleEntryFolders(buildNavTree(navFolders(data), (folder) => items.filter((item) => item.folder === folder))));
};

/**
 * The contents of one folder — its sub-folders and screens, without the
 * folder row itself — or an empty list for an id that is not a folder.
 * A sidebar scoped to a folder (`handle.sidebarScope`) renders this, so it
 * holds that folder's entries and nothing else.
 */
export const folderContents = (folderId: string, tree: NavTreeNode[] = navTree()): NavTreeNode[] =>
  tree.find((node) => node.kind === "folder" && node.id === folderId)?.children ?? [];

/** Every folder id in `nodes`, at any depth, in tree order. */
export const allFolderIds = (nodes: readonly NavTreeNode[]): string[] =>
  nodes.flatMap((node) => (node.kind === "folder" ? [node.id, ...allFolderIds(node.children ?? [])] : []));

/** The nodes from a root down to the first node `match` accepts (depth-first), or `undefined`. */
const pathTo = (tree: readonly NavTreeNode[], match: (node: NavTreeNode) => boolean): NavTreeNode[] | undefined => {
  for (const node of tree) {
    if (match(node)) return [node];
    const below = pathTo(node.children ?? [], match);
    if (below !== undefined) return [node, ...below];
  }
  return undefined;
};

/**
 * The folder ids from the top of the tree down to the screen at `to`, in order
 * — the chain the sidebar expands so the active screen is never hidden. A
 * destination folder's own route counts too, the folder itself included.
 * Empty for a path that is neither, and for a screen folded to the top level,
 * which has no folder ancestors to open.
 */
export const folderPath = (to: string, tree: NavTreeNode[] = navTree()): string[] =>
  (pathTo(tree, (node) => node.to === to) ?? [])
    .filter((node) => node.kind === "folder")
    .map((node) => node.id);

/**
 * The folder ids from the top of the tree down to the folder `id` itself,
 * inclusive — what the sidebar opens when a folder is clicked: opening a
 * sub-folder has to open the folders it lives in. Empty for an id that is not
 * a folder in this tree.
 */
export const folderChain = (id: string, tree: NavTreeNode[] = navTree()): string[] =>
  (pathTo(tree, (node) => node.kind === "folder" && node.id === id) ?? []).map((node) => node.id);

/** A node's name in `language`, and the language it is in — a data label falls back to English; chrome comes from the catalog. */
export const navLabelOf = (
  node: Pick<NavTreeNode, "labelKey" | "label">,
  translate: (key: string) => string,
  language: AppLanguage,
): { text: string; language: AppLanguage } =>
  node.label !== undefined ? localizedTextOf(node.label, language) : { text: translate(node.labelKey), language };
