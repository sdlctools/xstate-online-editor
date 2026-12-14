/**
 * **The projects in the shell's sidebar**: two branches (`views/main/navBranches.ts`), generated from the data.
 * - **Examples**: a folder per group (Runtime v2, Runtime v1, Basics, Orchestration), in it a folder
 *   per shipped project, in that its files.
 * - **My projects**: a folder per clone, in it its files; drawn only once there is one, and live — a clone added,
 *   renamed, moved or deleted, or a file of one, shows at once (the sidebar subscribes to the store, `navBranches.ts`).
 *   A clone in a folder (`StoredProject.folder`, `team/drafts`) is drawn in it, the folders nested at any depth.
 * - **Local folder**, only under `yarn local` (`localFolder.ts`): a folder per project of the folder on disk, in it its
 *   files, live as My projects; a project in a sub-folder on disk (its id `team/drafts/starter`) in the same folders
 *   here. Its tooltip names the folder, and a line in it says when the dev server isn't answering, or it holds no
 *   project yet.
 *
 * A project's folder is a destination of its own (`to`: its entry), so its name opens it and its chevron opens the
 * folder; it is drawn as the folder it is (the groups' icon), its entry as the file that runs. Its files in sub-folders
 * (`lib/utils.ts`) are drawn in folders of their own (an open folder's outline, any depth), each file by its name. Each
 * file is a screen at its own address. Every link keeps the page's query (the tab, the view).
 *
 * **Folder ids** never meet: a group's is its branch's and its path with a trailing `/` (`local/team/`), a project's its
 * branch's and its id (`local/team/starter`; an example's under its group's, `examples/basics/starter`), a folder of its
 * files the project's, `//`, and its path (`local/team/starter//lib`).
 *
 * **A file that defines a state machine** (`machineFiles.ts`, once its project has been run) is drawn as a robot, its
 * tooltip naming the machines; the entry keeps its own icon, its tooltip saying the entry and what it defines. Other
 * files are drawn as text; one that couldn't be run on its own says so in its tooltip.
 */
import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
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
import { ENTRY_FILE, folderSegments, KIND_SEGMENT, lastSegment, orderedPaths, parentFolder, type ProjectKind } from "./projectFiles";
import type { StoredProject } from "./projectStore";
import { EXAMPLE_GROUPS, SHIPPED_PROJECTS, type ShippedProject } from "./shipped";

/** The shell's folders of projects: their ids, which prefix their sub-folders' (`examples/basics/starter`). */
export const EXAMPLES_FOLDER_ID = "examples";
export const MY_PROJECTS_FOLDER_ID = "projects";
export const LOCAL_FOLDER_ID = "local";

export type { ProjectKind };

/** A path's segments, each encoded for the address (`lib/utils.ts` → `lib/utils.ts`; a space → `%20`). */
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/**
 * A project's address, with a file of it when `path` is given (`/examples/starter/main.ts`); its entry when not. A
 * Local folder project's id is its path on disk, and the address has its folders as they are
 * (`/local/team/drafts/starter/main.ts`; `useOpenProject` tells the project from the file by the projects it knows).
 */
export const projectRoute = (kind: ProjectKind, id: string, path?: string) =>
  `/${KIND_SEGMENT[kind]}/${encodePath(id)}${path === undefined ? "" : `/${encodePath(path)}`}`;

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
    // Its name: the folders on the way to it are the sidebar's.
    label: { en: lastSegment(path) },
    icon: path === ENTRY_FILE ? ENTRY_FILE_ICON : names !== null && names !== undefined && names.length > 0 ? MACHINE_FILE_ICON : PLAIN_FILE_ICON,
    ...(hint !== undefined ? { hint } : {}),
    folder,
    keepSearch: true,
  };
};

/** A project's icon in the sidebar: a folder, as the groups' (a project is a folder of files). */
export const PROJECT_ICON: SvgIconComponent = FolderRoundedIcon;
/** A folder of a project's files (`lib/`): an outline, lighter than a project's. */
export const FILE_FOLDER_ICON: SvgIconComponent = FolderOutlinedIcon;

/** A folder named by data (its own name, the same in every language), kept a folder even holding one row. */
const namedFolder = (id: string, name: string, icon: SvgIconComponent): NavFolder => ({
  id,
  labelKey: "nav.folder",
  label: { en: name, he: name },
  icon,
  keepFolder: true,
  children: [],
});

/**
 * A project as a folder of the sidebar (`id`: the folder's), a destination of its own (its entry), its files as its
 * screens — in a folder of their own for each folder of the project's (`lib/utils.ts` in `lib`), at any depth — each
 * drawn by what `machines` says of it.
 */
function projectFolder(kind: ProjectKind, projectId: string, label: LocalizedText, paths: readonly string[], id: string, items: NavItem[], machines: MachineFilesSnapshot): NavFolder {
  const own = machines[machineFilesKey(kind, projectId)];
  const dirs = new Map<string, NavFolder>();
  const top: NavFolder[] = [];
  /** The sidebar folder of the project's folder `dir` (`""`: the project's own), made on the way. */
  const folderOf = (dir: string): string => {
    if (dir === "") return id;
    if (!dirs.has(dir)) {
      const folder = namedFolder(`${id}//${dir}`, lastSegment(dir), FILE_FOLDER_ICON);
      dirs.set(dir, folder);
      const parent = parentFolder(dir);
      if (parent === "") top.push(folder);
      else {
        folderOf(parent);
        (dirs.get(parent)!.children as NavFolder[]).push(folder);
      }
    }
    return dirs.get(dir)!.id;
  };
  // Every folder first, in path order, so their order is their names' whatever the files'.
  for (const dir of [...new Set(paths.map(parentFolder))].sort((a, b) => a.localeCompare(b))) folderOf(dir);
  for (const path of paths) items.push(fileItem(kind, projectId, path, folderOf(parentFolder(path)), own));
  return { id, labelKey: "nav.project", label, icon: PROJECT_ICON, to: projectRoute(kind, projectId), keepSearch: true, keepFolder: true, ...(top.length > 0 ? { children: top } : {}) };
}

/**
 * **Projects in their folders**: the folders on the way to each (`folder`: its path, `""` the top), nested at any depth,
 * named as they are, each holding its folders (by name) and then its projects (in the order given). `branch`: the
 * branch's folder id, which prefixes the folders' (`local/team/`).
 */
function inFolders(branch: string, projects: readonly { folder: string; node: NavFolder }[]): NavFolder[] {
  type Group = { node: NavFolder; groups: Map<string, Group>; projects: NavFolder[] };
  const root: Group = { node: namedFolder(branch, "", FolderRoundedIcon), groups: new Map(), projects: [] };
  for (const { folder, node } of projects) {
    let group = root;
    const trail: string[] = [];
    for (const segment of folderSegments(folder)) {
      trail.push(segment);
      let next = group.groups.get(segment);
      if (next === undefined) {
        next = { node: namedFolder(`${branch}/${trail.join("/")}/`, segment, FolderRoundedIcon), groups: new Map(), projects: [] };
        group.groups.set(segment, next);
      }
      group = next;
    }
    group.projects.push(node);
  }
  const contents = (group: Group): NavFolder[] => [
    ...[...group.groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, sub]) => ({ ...sub.node, children: contents(sub) })),
    ...group.projects,
  ];
  return contents(root);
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
      ungrouped.push(projectFolder("example", project.id, project.title, project.files, `${EXAMPLES_FOLDER_ID}/${project.id}`, items, machines));
      continue;
    }
    const id = `${EXAMPLES_FOLDER_ID}/${project.group}`;
    let group = groups.find((candidate) => candidate.id === id);
    if (group === undefined) {
      group = { id, labelKey: EXAMPLE_GROUPS[project.group], icon: FolderRoundedIcon, keepFolder: true, children: [] };
      groups.push(group);
    }
    group.children!.push(projectFolder("example", project.id, project.title, project.files, `${id}/${project.id}`, items, machines));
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
  const children = inFolders(
    MY_PROJECTS_FOLDER_ID,
    projects.map((project) => {
      const paths = orderedPaths(Object.keys(project.files));
      const node = projectFolder("mine", project.id, { en: project.title, he: project.title }, paths, `${MY_PROJECTS_FOLDER_ID}/${project.id}`, items, machines);
      return { folder: project.folder ?? "", node };
    }),
  );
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
    : inFolders(
        LOCAL_FOLDER_ID,
        local.projects.map((project) => ({
          folder: parentFolder(project.id),
          node: projectFolder("local", project.id, { en: project.title, he: project.title }, orderedPaths(Object.keys(project.files)), `${LOCAL_FOLDER_ID}/${project.id}`, items, machines),
        })),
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
