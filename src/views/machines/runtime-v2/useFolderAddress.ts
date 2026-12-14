import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { isFolderOf } from "../projects/folderContents";
import { localFolderSnapshot, subscribeLocalFolder } from "../projects/localFolder";
import { myProjectsSnapshot, subscribeMyProjects } from "../projects/myProjects";
import { spaceOf } from "../projects/places";
import { folderRoute, type ProjectKind } from "../projects/projectNav";
import { parentPath, type TreePaths } from "../projects/projectPaths";
import { SHIPPED_FOLDERS, SHIPPED_PROJECTS } from "../projects/shipped";
import { kindOf, pathOf } from "./useOpenProject";

/** A folder's page: its place, and its path there (`""`: the place's top). */
export type FolderAddress = { kind: ProjectKind; path: string };

const EXAMPLES_TREE: TreePaths = { folders: SHIPPED_FOLDERS, projects: SHIPPED_PROJECTS.map((project) => project.id) };

/** The folder nearest `path` that is still there, going up (the place's top at last). */
const nearestFolder = (tree: TreePaths, path: string) => {
  let at = parentPath(path);
  while (at !== "" && !isFolderOf(tree, at)) at = parentPath(at);
  return at;
};

/**
 * **Does the address name a folder?** Runtime v2's addresses name a project, a file of it, or — the trail's links, a
 * folder card's — a folder of a place (`/projects/team`, `/examples/basics`), or a place's top (`/projects`,
 * `/examples`, `/local`): the page shows a folder's page then (`FolderView.tsx`), else the project. A reader's place's
 * folder is known once its tree is in; until then (and while its server doesn't answer) the address is the project
 * page's to wait on, but for the top, which always is one. With the Local folder off, nothing at `/local` is.
 *
 * The folder on screen **renamed or moved** (the sidebar's ⋮, a card's) is followed to where it went; **deleted**, the
 * page goes up to the nearest folder still there — the address stays this folder's meanwhile, so the project page never
 * takes it for a project not there.
 */
export function useFolderAddress(): FolderAddress | null {
  const { pathname, search } = useLocation();
  const { "*": splat } = useParams();
  const navigate = useNavigate();
  const mine = useSyncExternalStore(subscribeMyProjects, myProjectsSnapshot);
  const local = useSyncExternalStore(subscribeLocalFolder, localFolderSnapshot);
  const kind = kindOf(pathname);
  const path = pathOf(splat);
  const snapshot = kind === "mine" ? mine : kind === "local" ? local : null;
  const tree: TreePaths | null =
    kind === "example"
      ? EXAMPLES_TREE
      : snapshot !== null && snapshot.connection === "ok"
        ? { folders: snapshot.folders, projects: snapshot.projects.map((project) => project.path) }
        : null;
  const at: FolderAddress | null =
    pathname === "/" || (kind !== "example" && snapshot === null)
      ? null
      : path === "" || (tree !== null && isFolderOf(tree, path))
        ? { kind, path }
        : null;

  // The folder last on screen, to tell it gone from an address that never was one.
  const [shown, setShown] = useState<FolderAddress | null>(null);
  if (at !== null && (shown === null || shown.kind !== at.kind || shown.path !== at.path)) setShown(at);
  const gone = at === null && tree !== null && shown !== null && shown.kind === kind && shown.path === path;

  const leave = useEffectEvent(() => {
    if (tree === null || kind === "example") return;
    const moved = spaceOf(kind)?.movedPath(path) ?? path;
    const to = moved !== path && isFolderOf(tree, moved) ? moved : nearestFolder(tree, path);
    void navigate({ pathname: folderRoute(kind, to), search }, { replace: true });
  });
  useEffect(() => {
    if (gone) leave();
  }, [gone, kind, path]);

  return gone ? shown : at;
}
