import { folderActionsOf } from "../machines/projects/folderActions";
import { localFolderSnapshot, subscribeLocalFolder } from "../machines/projects/localFolder";
import { machineFilesSnapshot, subscribeMachineFiles } from "../machines/projects/machineFiles";
import { myProjectsSnapshot, subscribeMyProjects } from "../machines/projects/myProjects";
import { examplesNavBranch, localNavBranch, myProjectsNavBranch } from "../machines/projects/projectNav";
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
  // The shipped examples in their folders, a route per file (`/examples/<path>/<file>`, `projectNav.ts`).
  examplesNavBranch(undefined, data.machines),
  // The reader's own projects (`/projects/<path>/<file>`); then, under `yarn local` only, the Local folder's
  // (`/local/<path>/<file>`). Their folders carry actions (New folder, Rename, Move, Delete: `folderActions.ts`).
  myProjectsNavBranch(data.projects, data.machines, folderActionsOf("mine")),
  ...[localNavBranch(data.local ?? null, data.machines, folderActionsOf("local"))].filter((branch) => branch !== null),
];

/** What the branches put beside the sidebar's tree: their folders' questions (`FolderDialogs.tsx`). */
export { default as NavBranchesHost } from "../machines/projects/FolderDialogs";

/**
 * What the branches are made of that changes: the reader's projects, the Local folder (`null` when it is off; left
 * out, off), and which files of every project define a machine (`machineFiles.ts`: a robot icon). Passed down the
 * registries (`navTree(data)`).
 */
export type NavBranchData = {
  projects: ReturnType<typeof myProjectsSnapshot>;
  local?: ReturnType<typeof localFolderSnapshot>;
  machines: ReturnType<typeof machineFilesSnapshot>;
};

/**
 * **What the branches are made of changes while the page is open** (a clone added, renamed, deleted, a file of one;
 * the Local folder's projects, loaded or changed on disk; a project's machines found): the sidebar subscribes here (`useSyncExternalStore`) and builds its tree anew when
 * the snapshot changes.
 */
export const subscribeNavBranches = (listener: () => void) => {
  const offProjects = subscribeMyProjects(listener);
  const offLocal = subscribeLocalFolder(listener);
  const offMachines = subscribeMachineFiles(listener);
  return () => {
    offProjects();
    offLocal();
    offMachines();
  };
};

/** The last snapshot made: the same object while neither part changed (`useSyncExternalStore` asks for that). */
let lastData: NavBranchData | null = null;
export const navBranchesSnapshot = (): NavBranchData => {
  const projects = myProjectsSnapshot();
  const local = localFolderSnapshot();
  const machines = machineFilesSnapshot();
  if (lastData === null || lastData.projects !== projects || lastData.local !== local || lastData.machines !== machines) lastData = { projects, local, machines };
  return lastData;
};
