/**
 * **The projects in the shell's sidebar**: two branches (`views/main/navBranches.ts`), generated from the data.
 * - **Examples**: a folder per group (Runtime v2, Runtime v1, Basics, Orchestration), in it a folder
 *   per shipped project, in that its files.
 * - **My projects**: a folder per clone, in it its files; drawn only once there is one, and live — a clone added,
 *   renamed or deleted, or a file of one, shows at once (the sidebar subscribes to the store, `navBranches.ts`).
 * - **Local folder**, only under `yarn local` (`localFolder.ts`): a folder per project of the folder on disk, in it its
 *   files, live as My projects; its tooltip names the folder, and a line in it says when the dev server isn't
 *   answering, or it holds no project yet.
 *
 * A project's folder is a destination of its own (`to`: its entry), so its name opens it and its chevron opens the
 * folder; it is drawn as the folder it is (the groups' icon), its entry as the file that runs. Each file is a screen at
 * its own address. Every link keeps the page's query (the tab, the view).
 *
 * **A file that defines a state machine** (`machineFiles.ts`, once its project has been run) is drawn as a robot, its
 * tooltip naming the machines; the entry keeps its own icon, its tooltip saying the entry and what it defines. Other
 * files are drawn as text; one that couldn't be run on its own says so in its tooltip.
 */
import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import FolderSpecialRoundedIcon from "@mui/icons-material/FolderSpecialRounded";
import ComputerRoundedIcon from "@mui/icons-material/ComputerRounded";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";

import type { LocalizedText } from "../../../lib/localizedText";
import type { NavBranch } from "../../main/navBranches";
import type { NavFolder } from "../../main/navFolders";
import type { NavHint, NavItem } from "../../main/navItems";
import EntryMachineIcon from "./EntryMachineIcon";
import { LOCAL_FOLDER_COMMAND, type LocalFolderSnapshot } from "./localFolder";
import type { FileMachines } from "./machineExports";
import { machineFilesKey, type MachineFilesSnapshot } from "./machineFiles";
import { ENTRY_FILE, KIND_SEGMENT, orderedPaths, type ProjectKind } from "./projectFiles";
import type { StoredProject } from "./projectStore";
import { EXAMPLE_GROUPS, SHIPPED_PROJECTS, type ShippedProject } from "./shipped";

/** The shell's folders of projects: their ids, which prefix their sub-folders' (`examples/basics/starter`). */
export const EXAMPLES_FOLDER_ID = "examples";
export const MY_PROJECTS_FOLDER_ID = "projects";
export const LOCAL_FOLDER_ID = "local";

export type { ProjectKind };

/** A path's segments, each encoded for the address (`lib/utils.ts` → `lib/utils.ts`; a space → `%20`). */
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** A project's address, with a file of it when `path` is given (`/examples/starter/main.ts`); its entry when not. */
export const projectRoute = (kind: ProjectKind, id: string, path?: string) =>
  `/${KIND_SEGMENT[kind]}/${encodeURIComponent(id)}${path === undefined ? "" : `/${encodePath(path)}`}`;

/**
 * The icons of a project's files: its entry (the root machine: the robot with a badge, `EntryMachineIcon`), a file
 * that defines a machine (the same robot: the same kind of thing), any other file (a page).
 */
export const ENTRY_FILE_ICON = EntryMachineIcon as unknown as SvgIconComponent;
export const MACHINE_FILE_ICON: SvgIconComponent = SmartToyOutlinedIcon;
export const PLAIN_FILE_ICON: SvgIconComponent = DescriptionOutlinedIcon;

/**
 * What a file's tooltip says, when it says more than its path: the entry (and what it defines), the machines a file
 * defines, or that it couldn't be run on its own. `names`: its machines' export names; `null`, unknown; `undefined`,
 * not known yet (its project not run yet).
 */
export function fileHint(path: string, names: readonly string[] | null | undefined): NavHint | undefined {
  const values = { file: path, names: (names ?? []).join(", "), count: names?.length ?? 0 };
  if (path === ENTRY_FILE) return names !== null && names !== undefined && names.length > 0 ? { key: "nav.fileHint.entryMachine", values } : { key: "nav.fileHint.entry", values };
  if (names === null) return { key: "nav.fileHint.unknown", values };
  return names !== undefined && names.length > 0 ? { key: "nav.fileHint.machine", values } : undefined;
}

/**
 * A file as a screen of the sidebar: a link to its address, named by its path (data, left to right), drawn as what
 * it is (`machines`: its project's files' machines, when known).
 */
const fileItem = (kind: ProjectKind, id: string, path: string, folder: string, machines: FileMachines | undefined): NavItem => {
  const names = machines?.[path];
  const hint = fileHint(path, names);
  return {
    to: projectRoute(kind, id, path),
    labelKey: "nav.file",
    label: { en: path },
    icon: path === ENTRY_FILE ? ENTRY_FILE_ICON : names !== null && names !== undefined && names.length > 0 ? MACHINE_FILE_ICON : PLAIN_FILE_ICON,
    ...(hint !== undefined ? { hint } : {}),
    folder,
    keepSearch: true,
  };
};

/** A project's icon in the sidebar: a folder, as the groups' (a project is a folder of files). */
export const PROJECT_ICON: SvgIconComponent = FolderRoundedIcon;

/**
 * A project as a folder of the sidebar, a destination of its own (its entry), its files as its screens, each drawn
 * by what `machines` says of it.
 */
function projectFolder(kind: ProjectKind, id: string, label: LocalizedText, paths: readonly string[], parent: string, items: NavItem[], machines: MachineFilesSnapshot): NavFolder {
  const folder = `${parent}/${id}`;
  const own = machines[machineFilesKey(kind, id)];
  for (const path of paths) items.push(fileItem(kind, id, path, folder, own));
  return { id: folder, labelKey: "nav.project", label, icon: PROJECT_ICON, to: projectRoute(kind, id), keepSearch: true, keepFolder: true };
}

/**
 * **The Examples branch**: a folder per group, in {@link EXAMPLE_GROUPS}' order, a folder per project in it.
 * `machines`: which of their files define a machine, as known so far.
 */
export function examplesNavBranch(projects: readonly ShippedProject[] = SHIPPED_PROJECTS, machines: MachineFilesSnapshot = {}): NavBranch {
  const items: NavItem[] = [];
  const groups: NavFolder[] = [];
  const ungrouped: NavFolder[] = [];
  for (const project of projects) {
    if (project.group === undefined) {
      ungrouped.push(projectFolder("example", project.id, project.title, project.files, EXAMPLES_FOLDER_ID, items, machines));
      continue;
    }
    const id = `${EXAMPLES_FOLDER_ID}/${project.group}`;
    let group = groups.find((candidate) => candidate.id === id);
    if (group === undefined) {
      group = { id, labelKey: EXAMPLE_GROUPS[project.group], icon: FolderRoundedIcon, keepFolder: true, children: [] };
      groups.push(group);
    }
    group.children!.push(projectFolder("example", project.id, project.title, project.files, id, items, machines));
  }
  return { folder: { id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples", icon: AccountTreeRoundedIcon, children: [...groups, ...ungrouped] }, items };
}

/**
 * **The My projects branch**: a folder per clone, in the order they were made; `null` while there is none (no empty
 * folder, and no empty menu on the rail). A clone's title is the reader's own words, whatever the language: the same
 * text for every language, never marked as English. `machines`: which of their files define a machine, as known so far.
 */
export function myProjectsNavBranch(projects: readonly StoredProject[], machines: MachineFilesSnapshot = {}): NavBranch | null {
  if (projects.length === 0) return null;
  const items: NavItem[] = [];
  const children = projects.map((project) => {
    const paths = orderedPaths(Object.keys(project.files));
    return projectFolder("mine", project.id, { en: project.title, he: project.title }, paths, MY_PROJECTS_FOLDER_ID, items, machines);
  });
  return { folder: { id: MY_PROJECTS_FOLDER_ID, labelKey: "nav.folders.myProjects", icon: FolderSpecialRoundedIcon, children }, items };
}

/** The Local folder's icon: the machine's own disk (distinct on the rail from the other folders'). */
export const LOCAL_FOLDER_ICON: SvgIconComponent = ComputerRoundedIcon;

/**
 * **The Local folder branch**: a folder per project of the folder on disk, by id; `null` when the Local folder is off
 * (`local` is `null`: plain `yarn dev`, a build). Always drawn when on, empty or not: its tooltip names the folder on
 * disk, and a line in it says what it can't show — the dev server not answering (`yarn local` stopped), its list
 * refused, the list loading, or no project in it yet. A project's title is data, as a clone's.
 */
export function localNavBranch(local: LocalFolderSnapshot | null, machines: MachineFilesSnapshot = {}): NavBranch | null {
  if (local === null) return null;
  const items: NavItem[] = [];
  const unreachable = local.connection === "down" || local.connection === "refused";
  const children = unreachable
    ? []
    : local.projects.map((project) =>
        projectFolder("local", project.id, { en: project.title, he: project.title }, orderedPaths(Object.keys(project.files)), LOCAL_FOLDER_ID, items, machines),
      );
  const down: NavHint = { key: "nav.folders.localDown", values: { command: LOCAL_FOLDER_COMMAND } };
  const note: NavHint | undefined =
    local.connection === "down"
      ? down
      : local.connection === "refused"
        ? { key: "nav.folders.localRefused", values: { message: local.problem ?? "" } }
        : local.connection === "loading"
          ? { key: "nav.folders.localLoading" }
          : local.projects.length === 0
            ? { key: "nav.folders.localEmpty" }
            : undefined;
  return {
    folder: {
      id: LOCAL_FOLDER_ID,
      labelKey: "nav.folders.local",
      icon: LOCAL_FOLDER_ICON,
      // Where it is on disk once the server has said; until then, what its line says (loading, not answering).
      hint: local.dir !== undefined ? { key: "nav.folders.localHint", values: { dir: local.dir } } : (note ?? down),
      ...(note !== undefined ? { note } : {}),
      children,
    },
    items,
  };
}
