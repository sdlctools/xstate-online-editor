/**
 * **The places the reader's projects are kept**: My projects (the browser, `myProjects.ts`) and the Local folder (the
 * disk, under `yarn local`, `localFolder.ts`) — each a store of the same kind (`projectSpace.ts`), so the page, the
 * sidebar's folder actions and a copy between them treat them alike.
 */
import { localStore } from "./localFolder";
import { myProjectsSpace } from "./myProjects";
import type { ProjectKind } from "./projectFiles";
import type { ProjectSpace } from "./projectSpace";

/** A place the reader's projects are kept: `mine` (the browser) or `local` (the disk). */
export type ProjectPlace = Exclude<ProjectKind, "example">;

/** A place's store: the Local folder's is `null` while its chunk loads, and when it is off. */
export const spaceOf = (place: ProjectPlace): ProjectSpace | null => (place === "mine" ? myProjectsSpace() : localStore());
