/**
 * **The projects in the shell's sidebar**: two branches (`views/main/navBranches.ts`), generated from the data.
 * - **Examples**: a folder per group (Runtime v2, Runtime v1, Basics, Orchestration, Settle machines), in it a folder
 *   per shipped project, in that its files.
 * - **My projects**: a folder per clone, in it its files; drawn only once there is one, and live — a clone added,
 *   renamed or deleted, or a file of one, shows at once (the sidebar subscribes to the store, `navBranches.ts`).
 *
 * A project's folder is a destination of its own (`to`: its entry), so its name opens it and its chevron opens the
 * folder; it is drawn as the folder it is (the groups' icon), its entry as the file that runs. Each file is a screen at
 * its own address. Every link keeps the page's query (the tab, the view).
 */
import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import FolderSpecialRoundedIcon from "@mui/icons-material/FolderSpecialRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";

import type { LocalizedText } from "../../../lib/localizedText";
import type { NavBranch } from "../../main/navBranches";
import type { NavFolder } from "../../main/navFolders";
import type { NavItem } from "../../main/navItems";
import { ENTRY_FILE, orderedPaths } from "./projectFiles";
import type { StoredProject } from "./projectStore";
import { EXAMPLE_GROUPS, SHIPPED_PROJECTS, type ShippedProject } from "./shipped";

/** The shell's two folders: their ids, which prefix their sub-folders' (`examples/basics/starter`). */
export const EXAMPLES_FOLDER_ID = "examples";
export const MY_PROJECTS_FOLDER_ID = "projects";

/** Which kind a project is: a shipped example (`/examples/…`) or the reader's own (`/projects/…`). */
export type ProjectKind = "example" | "mine";

/** A path's segments, each encoded for the address (`lib/utils.ts` → `lib/utils.ts`; a space → `%20`). */
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** A project's address, with a file of it when `path` is given (`/examples/starter/main.ts`); its entry when not. */
export const projectRoute = (kind: ProjectKind, id: string, path?: string) =>
  `/${kind === "example" ? "examples" : "projects"}/${encodeURIComponent(id)}${path === undefined ? "" : `/${encodePath(path)}`}`;

/** A file as a screen of the sidebar: a link to its address, named by its path (data, left to right). */
const fileItem = (kind: ProjectKind, id: string, path: string, folder: string): NavItem => ({
  to: projectRoute(kind, id, path),
  labelKey: "nav.file",
  label: { en: path },
  icon: path === ENTRY_FILE ? PlayCircleOutlineRoundedIcon : DescriptionOutlinedIcon,
  folder,
  keepSearch: true,
});

/** A project's icon in the sidebar: a folder, as the groups' (a project is a folder of files). */
export const PROJECT_ICON: SvgIconComponent = FolderRoundedIcon;

/** A project as a folder of the sidebar, a destination of its own (its entry), its files as its screens. */
function projectFolder(kind: ProjectKind, id: string, label: LocalizedText, paths: readonly string[], parent: string, items: NavItem[]): NavFolder {
  const folder = `${parent}/${id}`;
  for (const path of paths) items.push(fileItem(kind, id, path, folder));
  return { id: folder, labelKey: "nav.project", label, icon: PROJECT_ICON, to: projectRoute(kind, id), keepSearch: true, keepFolder: true };
}

/** **The Examples branch**: a folder per group, in {@link EXAMPLE_GROUPS}' order, a folder per project in it. */
export function examplesNavBranch(projects: readonly ShippedProject[] = SHIPPED_PROJECTS): NavBranch {
  const items: NavItem[] = [];
  const groups: NavFolder[] = [];
  const ungrouped: NavFolder[] = [];
  for (const project of projects) {
    if (project.group === undefined) {
      ungrouped.push(projectFolder("example", project.id, project.title, project.files, EXAMPLES_FOLDER_ID, items));
      continue;
    }
    const id = `${EXAMPLES_FOLDER_ID}/${project.group}`;
    let group = groups.find((candidate) => candidate.id === id);
    if (group === undefined) {
      group = { id, labelKey: EXAMPLE_GROUPS[project.group], icon: FolderRoundedIcon, keepFolder: true, children: [] };
      groups.push(group);
    }
    group.children!.push(projectFolder("example", project.id, project.title, project.files, id, items));
  }
  return { folder: { id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples", icon: AccountTreeRoundedIcon, children: [...groups, ...ungrouped] }, items };
}

/**
 * **The My projects branch**: a folder per clone, in the order they were made; `null` while there is none (no empty
 * folder, and no empty menu on the rail). A clone's title is the reader's own words, whatever the language: the same
 * text for every language, never marked as English.
 */
export function myProjectsNavBranch(projects: readonly StoredProject[]): NavBranch | null {
  if (projects.length === 0) return null;
  const items: NavItem[] = [];
  const children = projects.map((project) => {
    const paths = orderedPaths(Object.keys(project.files));
    return projectFolder("mine", project.id, { en: project.title, he: project.title }, paths, MY_PROJECTS_FOLDER_ID, items);
  });
  return { folder: { id: MY_PROJECTS_FOLDER_ID, labelKey: "nav.folders.myProjects", icon: FolderSpecialRoundedIcon, children }, items };
}
