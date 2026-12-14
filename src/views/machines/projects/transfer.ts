/**
 * **A project from one place to another** — or to another folder of the same place: the same `project.json` and the
 * same files and empty folders, as they are (`projectMeta.ts`, `projectPaths.ts`), so a project moves between My projects and the Local
 * folder losslessly. Cloning a shipped example is a copy from a read-only place, its `project.json` made anew: the
 * clone's title and the example it came from (`origin`, what Reset changes brings back).
 */
import { newMeta } from "./projectMeta";
import { lastSegment } from "./projectPaths";
import type { ProjectSpace, SpaceOutcome } from "./projectSpace";
import type { ShippedProject } from "./shipped";
import type { ProjectData } from "./spaceBackend";

/**
 * `project` copied into `folder` of `to` (`""`: the top), under its own name — or the first `<name>-2` … free there.
 * Its name is `name` when given (a clone's, from its example's).
 */
export const copyProject = (project: ProjectData & { path: string }, to: ProjectSpace, folder: string, name = lastSegment(project.path)): Promise<SpaceOutcome> =>
  to.createProject(folder, name, { meta: project.meta, files: project.files, ...(project.folders !== undefined ? { folders: project.folders } : {}) });

/**
 * `path` of `from` moved into `folder` of `to`: copied there, then deleted where it was once the copy is in. In the
 * same place, a move of its own (`ProjectSpace.moveProject`).
 */
export async function moveProjectTo(from: ProjectSpace, path: string, to: ProjectSpace, folder: string): Promise<SpaceOutcome> {
  if (from === to) return from.moveProject(path, folder);
  const project = from.get(path);
  if (project === undefined) return { kind: "failed", reason: "missing" };
  const copied = await copyProject(project, to, folder);
  if (copied.kind !== "done") return copied;
  const removed = await from.remove(path);
  return removed.kind === "done" ? copied : removed;
}

/** A shipped example cloned into `folder` of `to`, titled `title`, named after the example (`starter`, `starter-2` …). */
export async function cloneExample(example: ShippedProject, files: ProjectData["files"], to: ProjectSpace, folder: string, title: string): Promise<SpaceOutcome> {
  return copyProject({ path: example.id, meta: newMeta(title, example.id), files }, to, folder);
}
