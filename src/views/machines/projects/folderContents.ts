/**
 * **What a folder of a place holds**, for its page (`runtime-v2/FolderView.tsx`): its own folders and its own
 * projects, one level down, each folder with how much is in it. A place's tree is its folders and its projects by path
 * (`projectPaths.ts`); a folder only on the way to a project is a folder all the same.
 */
import { isWithin, lastSegment, parentPath, segmentsOf, type TreePaths } from "./projectPaths";

/**
 * A folder in the folder: its path, its name, its own folders (one level down), its projects (at any depth), and
 * their paths (`inside`, by path: what its card shows a glimpse of).
 */
export type FolderSummary = { path: string; name: string; folders: number; projects: number; inside: string[] };

export type FolderContents = {
  /** Its folders, by name. */
  folders: FolderSummary[];
  /** Its projects' paths, by name. */
  projects: string[];
};

/** Every folder of the tree: those it has, and every one on the way to a project or to them. */
export function allFolders(tree: TreePaths): Set<string> {
  const folders = new Set<string>();
  const add = (path: string) => {
    const names = segmentsOf(path);
    for (let at = 1; at <= names.length; at++) folders.add(names.slice(0, at).join("/"));
  };
  for (const folder of tree.folders) add(folder);
  for (const project of tree.projects) add(parentPath(project));
  return folders;
}

/**
 * Is `path` a folder of the tree? The place's top (`""`) always is; a project, or a path inside one, is not.
 */
export function isFolderOf(tree: TreePaths, path: string): boolean {
  if (path === "") return true;
  if ([...tree.projects].some((project) => isWithin(path, project))) return false;
  return allFolders(tree).has(path);
}

/** What the folder `at` holds (`""`: the place's top); `null` when it is no folder of the tree. */
export function folderContents(tree: TreePaths, at: string): FolderContents | null {
  if (!isFolderOf(tree, at)) return null;
  const projects = [...tree.projects];
  const folders = [...allFolders(tree)];
  const inside = (path: string) => (at === "" ? true : isWithin(path, at) && path !== at);
  const own = (path: string) => inside(path) && parentPath(path) === at;
  const byName = (a: string, b: string) => lastSegment(a).localeCompare(lastSegment(b));
  return {
    folders: folders
      .filter(own)
      .sort(byName)
      .map((path) => {
        const held = projects.filter((project) => isWithin(project, path)).sort((a, b) => a.localeCompare(b));
        return { path, name: lastSegment(path), folders: folders.filter((folder) => parentPath(folder) === path).length, projects: held.length, inside: held };
      }),
    projects: projects.filter(own).sort(byName),
  };
}
