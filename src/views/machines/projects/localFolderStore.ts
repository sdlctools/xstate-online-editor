/**
 * **The Local folder's store** (`.claude/rules/local-folder.md`): the place's store (`projectSpace.ts`, as My
 * projects') over the dev server's handler (`localFolderClient.ts`), and what only a folder on disk has — a change
 * there made by someone else (another editor, a coding assistant) comes as the dev server's HMR event
 * ({@link LOCAL_CHANGED_EVENT}, {@link wireLiveReload}). Loaded only by `localFolder.ts`, only under `yarn local`.
 */
import { localFolderClient } from "./localFolderClient";
import { ProjectSpace } from "./projectSpace";
import type { ProjectSpaceBackend } from "./spaceBackend";

/** The HMR event a change on disk comes as — `LOCAL_CHANGED_EVENT` in `plugins/localProjectsStorage.ts`. */
export const LOCAL_CHANGED_EVENT = "xstate-online-editor:local-changed";

/** What the store hears from the dev server: Vite's `import.meta.hot`, or a test's stand-in. */
export type HotEvents = { on(event: string, listener: (data: unknown) => void): void };

/**
 * **Live reload**: a change on disk (`{ project, paths }`) reads the project again, in the place's queue (after the
 * writes under way), taken only when it differs from what the store knows is there — so the store's own writes, which
 * the server doesn't send back anyway, never come back as a change; one in no project (`project: null`: a folder made,
 * moved or deleted, a project's folder with it) reads the tree again. The dev server's socket back after it was gone
 * (the store `down`) reads everything again.
 */
export function wireLiveReload(space: ProjectSpace, hot: HotEvents) {
  hot.on(LOCAL_CHANGED_EVENT, (data) => {
    const project = typeof data === "object" && data !== null ? (data as { project?: unknown }).project : undefined;
    if (typeof project === "string") void space.reloadProject(project);
    else if (project === null) void space.refresh();
  });
  hot.on("vite:ws:connect", () => {
    if (space.snapshot().connection === "down") void space.refresh();
  });
}

/** The store `localFolder.ts` installs: over the real client, hearing the dev server's events. */
export function createLocalFolderStore(client: ProjectSpaceBackend = localFolderClient, hot: HotEvents | undefined = import.meta.hot): ProjectSpace {
  const space = new ProjectSpace(client);
  if (hot !== undefined) wireLiveReload(space, hot);
  return space;
}
