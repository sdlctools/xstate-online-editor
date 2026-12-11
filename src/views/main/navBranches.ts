import { myProjects, subscribeMyProjects } from "../machines/projects/myProjects";
import { examplesNavBranch, myProjectsNavBranch } from "../machines/projects/projectNav";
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
export const navBranches = (data: NavBranchData = navBranchesSnapshot()): readonly NavBranch[] => [
  // The shipped examples, a folder per project and a route per file (`/examples/<id>/<file>`, `projectNav.ts`).
  examplesNavBranch(),
  // The reader's own projects (`/projects/<id>/<file>`), once there is one.
  ...[myProjectsNavBranch(data)].filter((branch) => branch !== null),
];

/**
 * **What the branches are made of changes while the page is open** (a clone added, renamed, deleted, a file of one):
 * the sidebar subscribes here (`useSyncExternalStore`) and builds its tree anew when the snapshot changes.
 */
export const subscribeNavBranches = subscribeMyProjects;
export const navBranchesSnapshot = myProjects;
/** What the branches are made of that changes: the reader's projects. Passed down the registries (`navTree(data)`). */
export type NavBranchData = ReturnType<typeof myProjects>;
