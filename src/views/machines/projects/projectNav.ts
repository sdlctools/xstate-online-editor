/**
 * **The projects in the shell's sidebar**: a branch per place (`views/main/navBranches.ts`), each made the same way
 * from its tree (`projectPaths.ts`) by {@link placeNavBranch}:
 *
 * - **Examples** — the shipped ones (`shipped.ts`), in their folders (`basics/`, `runtime-v2/`).
 * - **My projects** — the reader's, in the browser (`myProjects.ts`); always drawn, a line in it while it holds nothing.
 * - **Local folder**, only under `yarn local` (`localFolder.ts`): the folder on disk; its tooltip names the folder, and
 *   a line in it says when the dev server isn't answering, is loading, or it holds no project yet.
 *
 * In each, **the folders** of the tree, nested at any depth, empty ones too, before the projects, by name; **a project**
 * (a folder holding `project.json`) drawn as one with its own icon (`ProjectFolderIcon`), a destination of its own
 * (`to`: its entry), so its name opens it and its chevron opens the folder; **its files** in folders of their own for
 * each folder of the project's (`lib/utils.ts` in `lib`, an outlined folder), each file by its name, a screen at its
 * own address. Every link keeps the page's query (the tab, the view). The writable places' folders — and the place's
 * own row, when it has any — carry actions (`actionsOf`: Rename, Move, Delete), in a ⋮ menu beside the row.
 *
 * **A file that defines a state machine** (`machineFiles.ts`, once its project has been run) is drawn as a robot, its
 * tooltip naming the machines; the entry keeps its own icon, its tooltip saying the entry and what it defines. Other
 * files are drawn as text; one that couldn't be run on its own says so in its tooltip.
 *
 * **Folder ids** never meet: a folder of the tree's is its place's and its path with a trailing `/` (`local/team/`), a
 * project's its place's and its path (`local/team/starter`), a folder of a project's files the project's, `//`, and its
 * path (`local/team/starter//lib`).
 */
import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import ComputerRoundedIcon from "@mui/icons-material/ComputerRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import FolderSpecialRoundedIcon from "@mui/icons-material/FolderSpecialRounded";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";

import type { LocalizedText } from "../../../lib/localizedText";
import type { NavBranch } from "../../main/navBranches";
import type { NavAction, NavFolder } from "../../main/navFolders";
import type { NavHint, NavItem } from "../../main/navItems";
import EntryMachineIcon from "./EntryMachineIcon";
import { LOCAL_FOLDER_COMMAND, type LocalFolderSnapshot } from "./localFolder";
import type { FileMachines } from "./machineExports";
import { machineFilesKey, type MachineFilesSnapshot } from "./machineFiles";
import { ENTRY_FILE, KIND_SEGMENT, orderedPaths, projectFolders, type ProjectKind } from "./projectFiles";
import { titleOf } from "./projectMeta";
import { lastSegment, parentPath } from "./projectPaths";
import ProjectFolderIcon from "./ProjectFolderIcon";
import type { SpaceSnapshot } from "./projectSpace";
import { SHIPPED_FOLDERS, SHIPPED_PROJECTS, type ShippedProject } from "./shipped";

/** The shell's folders of projects: their ids, which prefix their sub-folders' (`examples/basics/`). */
export const EXAMPLES_FOLDER_ID = "examples";
export const MY_PROJECTS_FOLDER_ID = "projects";
export const LOCAL_FOLDER_ID = "local";

export type { ProjectKind };

/** A path's segments, each encoded for the address (`lib/utils.ts` → `lib/utils.ts`; a space → `%20`). */
const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/**
 * A project's address, with a file of it when `path` is given (`/examples/basics/starter/main.ts`); its entry when not.
 * A project's id is its path, and the address has its folders as they are (`/local/team/drafts/starter/main.ts`;
 * `useOpenProject` tells the project from the file by the projects there are).
 */
export const projectRoute = (kind: ProjectKind, id: string, path?: string) =>
  `/${KIND_SEGMENT[kind]}/${encodePath(id)}${path === undefined ? "" : `/${encodePath(path)}`}`;

/** A place's name (a catalog key), as its row in the sidebar says it. */
export const placeNameKey = (kind: ProjectKind) => (kind === "example" ? "nav.folders.examples" : kind === "local" ? "nav.folders.local" : "nav.folders.myProjects");

/** A folder's page (`""`: the place's top): `/projects/team/drafts`, `/examples`. */
export const folderRoute = (kind: ProjectKind, path: string) => `/${KIND_SEGMENT[kind]}${path === "" ? "" : `/${encodePath(path)}`}`;

/**
 * The icons of a project's files: its entry (the root machine: the robot with a badge, `EntryMachineIcon`), a file
 * that defines a machine (the same robot: the same kind of thing), any other file (a page).
 */
export const ENTRY_FILE_ICON = EntryMachineIcon as unknown as SvgIconComponent;
export const MACHINE_FILE_ICON: SvgIconComponent = SmartToyOutlinedIcon;
export const PLAIN_FILE_ICON: SvgIconComponent = DescriptionOutlinedIcon;
/** A project: the folder with a badge (it holds `project.json`). */
export const PROJECT_ICON = ProjectFolderIcon as unknown as SvgIconComponent;
/** A folder of the tree's: a folder of projects. */
export const FOLDER_ICON: SvgIconComponent = FolderRoundedIcon;
/** A folder of a project's files (`lib/`): an outline, lighter than the tree's. */
export const FILE_FOLDER_ICON: SvgIconComponent = FolderOutlinedIcon;
/** The Local folder's icon: the machine's own disk (distinct on the rail from the other places'). */
export const LOCAL_FOLDER_ICON: SvgIconComponent = ComputerRoundedIcon;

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
 * A file as a screen of the sidebar: a link to its address, named by its name (data, left to right; the folders on
 * the way to it are the sidebar's), drawn as what it is (`machines`: its project's files' machines, when known).
 */
const fileItem = (kind: ProjectKind, id: string, path: string, folder: string, machines: FileMachines | undefined): NavItem => {
  const names = machines?.[path];
  const hint = fileHint(path, names);
  return {
    to: projectRoute(kind, id, path),
    labelKey: "nav.file",
    label: { en: lastSegment(path) },
    icon: path === ENTRY_FILE ? ENTRY_FILE_ICON : names !== null && names !== undefined && names.length > 0 ? MACHINE_FILE_ICON : PLAIN_FILE_ICON,
    ...(hint !== undefined ? { hint } : {}),
    folder,
    keepSearch: true,
  };
};

/** A folder named by data (its own name, the same in every language), kept a folder even holding one row. */
const namedFolder = (id: string, name: string, icon: SvgIconComponent, actions?: readonly NavAction[]): NavFolder => ({
  id,
  labelKey: "nav.folder",
  label: { en: name, he: name },
  icon,
  keepFolder: true,
  children: [],
  ...(actions !== undefined && actions.length > 0 ? { actions } : {}),
});

/**
 * A project as a folder of the sidebar (`id`: the folder's), a destination of its own (its entry), its files as its
 * screens — in a folder of their own for each folder of the project's (`lib/utils.ts` in `lib`), at any depth, and its
 * empty folders (`kept`) too — each drawn by what `machines` says of it.
 */
function projectFolder(
  kind: ProjectKind,
  projectId: string,
  label: LocalizedText,
  paths: readonly string[],
  kept: readonly string[],
  id: string,
  items: NavItem[],
  machines: MachineFilesSnapshot,
): NavFolder {
  const own = machines[machineFilesKey(kind, projectId)];
  const dirs = new Map<string, NavFolder>();
  const top: NavFolder[] = [];
  /** The sidebar folder of the project's folder `dir` (`""`: the project's own), made on the way. */
  const folderOf = (dir: string): string => {
    if (dir === "") return id;
    let folder = dirs.get(dir);
    if (folder === undefined) {
      folder = namedFolder(`${id}//${dir}`, lastSegment(dir), FILE_FOLDER_ICON);
      dirs.set(dir, folder);
      const parent = parentPath(dir);
      if (parent === "") top.push(folder);
      else {
        folderOf(parent);
        dirs.get(parent)!.children!.push(folder);
      }
    }
    return folder.id;
  };
  // Every folder first — its files', and its empty ones — in path order, so their order is their names' whatever the files'.
  for (const dir of projectFolders(paths, kept)) folderOf(dir);
  for (const path of paths) items.push(fileItem(kind, projectId, path, folderOf(parentPath(path)), own));
  return { id, labelKey: "nav.project", label, icon: PROJECT_ICON, to: projectRoute(kind, projectId), keepSearch: true, keepFolder: true, ...(top.length > 0 ? { children: top } : {}) };
}

/** A place's tree as the sidebar takes it: its folders, and its projects with their titles and files' paths. */
export type PlaceTree = {
  folders: readonly string[];
  projects: readonly { path: string; title: LocalizedText; files: readonly string[]; folders?: readonly string[] }[];
};

/** How a place is drawn: its kind, its row (id, name, icon, tooltip, line), and its folders' actions (`""`: its own row's). */
export type PlaceBranch = {
  kind: ProjectKind;
  id: string;
  labelKey: string;
  icon: SvgIconComponent;
  hint?: NavHint;
  note?: NavHint;
  actionsOf?: (folder: string) => readonly NavAction[];
};

/**
 * **A place's branch**: its folders nested at any depth (empty ones too), each holding its folders (by name) and then
 * its projects (by name), every project a folder of its files. `machines`: which files define a machine, as known so far.
 */
export function placeNavBranch(place: PlaceBranch, tree: PlaceTree, machines: MachineFilesSnapshot = {}): NavBranch {
  const items: NavItem[] = [];
  type Group = { node: NavFolder; groups: Map<string, Group>; projects: NavFolder[] };
  const actions = (folder: string) => place.actionsOf?.(folder);
  const root: Group = { node: namedFolder(place.id, "", FOLDER_ICON), groups: new Map(), projects: [] };
  /** The group of the folder `path` (`""`: the place's own), made on the way. */
  const groupOf = (path: string): Group => {
    let group = root;
    let at = "";
    for (const name of path === "" ? [] : path.split("/")) {
      at = at === "" ? name : `${at}/${name}`;
      let next = group.groups.get(name);
      if (next === undefined) {
        next = { node: namedFolder(`${place.id}/${at}/`, name, FOLDER_ICON, actions(at)), groups: new Map(), projects: [] };
        group.groups.set(name, next);
      }
      group = next;
    }
    return group;
  };
  for (const folder of tree.folders) groupOf(folder);
  for (const project of [...tree.projects].sort((a, b) => a.path.localeCompare(b.path))) {
    groupOf(parentPath(project.path)).projects.push(
      projectFolder(place.kind, project.path, project.title, orderedPaths(project.files), project.folders ?? [], `${place.id}/${project.path}`, items, machines),
    );
  }
  const contents = (group: Group): NavFolder[] => [
    ...[...group.groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, sub]) => ({ ...sub.node, children: contents(sub) })),
    ...group.projects,
  ];
  const own = actions("");
  return {
    folder: {
      id: place.id,
      labelKey: place.labelKey,
      icon: place.icon,
      ...(place.hint !== undefined ? { hint: place.hint } : {}),
      ...(place.note !== undefined ? { note: place.note } : {}),
      ...(own !== undefined && own.length > 0 ? { actions: own } : {}),
      children: contents(root),
    },
    items,
  };
}

/** **The Examples branch**: the shipped projects in their folders. */
export function examplesNavBranch(projects: readonly ShippedProject[] = SHIPPED_PROJECTS, machines: MachineFilesSnapshot = {}, folders: readonly string[] = SHIPPED_FOLDERS): NavBranch {
  return placeNavBranch(
    { kind: "example", id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples", icon: AccountTreeRoundedIcon },
    { folders, projects: projects.map((project) => ({ path: project.id, title: project.title, files: project.files })) },
    machines,
  );
}

/** A place's snapshot as the sidebar takes it: each project titled by its `project.json`. */
const treeOf = (snapshot: SpaceSnapshot): PlaceTree => ({
  folders: snapshot.folders,
  projects: snapshot.projects.map((project) => ({ path: project.path, title: titleOf(project.meta, project.path), files: Object.keys(project.files), folders: project.folders })),
});

/**
 * **The My projects branch**: always drawn; a line in it while it holds nothing (no project, no folder) once its list
 * is in. `actionsOf`: its folders' actions (`navBranches.ts`).
 */
export function myProjectsNavBranch(snapshot: SpaceSnapshot, machines: MachineFilesSnapshot = {}, actionsOf?: PlaceBranch["actionsOf"]): NavBranch {
  const empty = snapshot.connection === "ok" && snapshot.projects.length === 0 && snapshot.folders.length === 0;
  return placeNavBranch(
    {
      kind: "mine",
      id: MY_PROJECTS_FOLDER_ID,
      labelKey: "nav.folders.myProjects",
      icon: FolderSpecialRoundedIcon,
      ...(empty ? { note: { key: "nav.folders.myProjectsEmpty" } } : {}),
      ...(actionsOf !== undefined ? { actionsOf } : {}),
    },
    treeOf(snapshot),
    machines,
  );
}

/**
 * **The Local folder branch**: `null` when the Local folder is off (`local` is `null`: plain `yarn dev`, a build).
 * Always drawn when on, empty or not: its tooltip names the folder on disk, and a line in it says what it can't show —
 * the dev server not answering (`yarn local` stopped), its tree refused, the tree loading, or nothing in it yet.
 */
export function localNavBranch(local: LocalFolderSnapshot | null, machines: MachineFilesSnapshot = {}, actionsOf?: PlaceBranch["actionsOf"]): NavBranch | null {
  if (local === null) return null;
  const unreachable = local.connection === "down" || local.connection === "refused";
  const down: NavHint = { key: "nav.folders.localDown", values: { command: LOCAL_FOLDER_COMMAND } };
  const note: NavHint | undefined =
    local.connection === "down"
      ? down
      : local.connection === "refused"
        ? { key: "nav.folders.localRefused", values: { message: local.problem ?? "" } }
        : local.connection === "loading"
          ? { key: "nav.folders.localLoading" }
          : local.projects.length === 0 && local.folders.length === 0
            ? { key: "nav.folders.localEmpty" }
            : undefined;
  return placeNavBranch(
    {
      kind: "local",
      id: LOCAL_FOLDER_ID,
      labelKey: "nav.folders.local",
      icon: LOCAL_FOLDER_ICON,
      // Where it is on disk once the server has said; until then, what its line says (loading, not answering).
      hint: local.dir !== undefined ? { key: "nav.folders.localHint", values: { dir: local.dir } } : (note ?? down),
      ...(note !== undefined ? { note } : {}),
      ...(actionsOf !== undefined && !unreachable ? { actionsOf } : {}),
    },
    unreachable ? { folders: [], projects: [] } : treeOf(local),
    machines,
  );
}
