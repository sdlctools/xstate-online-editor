import { examplesNavBranch } from "../machines/runtime-v2/exampleNav";
import type { NavFolder } from "./navFolders";
import type { NavItem } from "./navItems";

/**
 * **A branch of the sidebar made from data**: one folder — its sub-folders at any depth — and the screens filed
 * under them, generated together from one list, so the folders and their screens can never disagree and nothing is
 * copied by hand. `folder` joins `navFolders()`, `items` join `navItems()`; the tree, the folds, the open chain and
 * the rail treat them as any other folder and screen. Each item's `folder` names the branch's folder or one of its
 * sub-folders, and each item is a route of its own (`routes.tsx`).
 */
export type NavBranch = { folder: NavFolder; items: readonly NavItem[] };

/**
 * Every branch, in the order they follow the hand-written folders. **A function**, as the registries are: it is
 * evaluated when the tree is asked for.
 */
export const navBranches = (): readonly NavBranch[] => [
  // Runtime v2's examples: a route each, `/examples/<id>` (`exampleNav.ts`).
  examplesNavBranch(),
];
