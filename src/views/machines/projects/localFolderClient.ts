/**
 * **The studio's side of the Local folder's storage** — the handler `yarn local`'s dev server mounts under
 * `/__xstate-online-editor/` (`plugins/localProjectsStorage.ts`, whose header has the routes' shapes). Same origin as the
 * page, so the browser sends the page's own `Origin` and nothing else is needed. Every call answers in words the
 * store can act on — the dev server gone among them (`down`), the server's refusal with its reason (`refused`) — and
 * none throws. Ported from the MDX editor's `storageClient.ts` (`~/projects/react-mdx-blog`).
 *
 * Loaded only with the store (`localFolderStore.ts`), only under `yarn local`: never in a build.
 */
import type { ProjectFiles } from "./projectFiles";

/** Where the dev server answers — `LOCAL_PREFIX` in `plugins/localProjectsStorage.ts`. */
export const LOCAL_STORAGE_URL = "/__xstate-online-editor";

/** A project as the list names it: its id (its folder's path, `team/starter`), its title when it says one, its files' paths. */
export type LocalProjectSummary = { id: string; title?: string; files: string[] };
/** A project read whole: its files' text. */
export type LocalProjectFiles = { id: string; title?: string; files: Record<string, string> };

/** Nothing answered — the dev server is gone. */
export type Down = { kind: "down" };
/** The server would not do it, and why (its words). */
export type Refused = { kind: "refused"; message: string };

export type ListResult = { kind: "projects"; dir: string; projects: LocalProjectSummary[] } | Down | Refused;
export type ReadResult = { kind: "project"; project: LocalProjectFiles } | { kind: "missing" } | Down | Refused;
/** A file written; or another one is there already (write again with `overwrite`). */
export type WriteResult = { kind: "written"; path: string; created: boolean } | { kind: "exists"; path: string } | Down | Refused;
export type CreateResult = { kind: "created"; id: string } | { kind: "exists"; id: string } | Down | Refused;
export type DoneResult = { kind: "done" } | Down | Refused;
export type MoveResult = { kind: "moved"; to: string } | { kind: "exists"; to: string } | Down | Refused;

const errorOf = async (response: Response): Promise<string> => {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string") return body.error;
  } catch {
    // Not the handler's JSON — the status will do.
  }
  return `The dev server answered ${response.status}.`;
};

/** A request to the storage; `undefined` when nothing answered. */
const call = async (path: string, init?: RequestInit): Promise<Response | undefined> => {
  try {
    return await fetch(`${LOCAL_STORAGE_URL}${path}`, init);
  } catch {
    return undefined;
  }
};

/** A JSON write (every method but GET): the handler takes nothing else. */
const send = (path: string, method: string, body: unknown) => call(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** The answer's JSON, or `undefined` when it isn't (an HTML page where no handler is mounted). */
const jsonOf = async <T>(response: Response): Promise<T | undefined> => {
  try {
    return (await response.json()) as T;
  } catch {
    return undefined;
  }
};

/** Not the handler: what answered is a dev server without the Local folder (plain `yarn dev`), its HTML for any address. */
const notTheHandler: Refused = { kind: "refused", message: "The dev server has no Local folder: is it yarn local?" };

const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

/** Every project in the folder, and the folder's path. */
export const listLocalProjects = async (): Promise<ListResult> => {
  const response = await call("/projects");
  if (response === undefined) return { kind: "down" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = await jsonOf<{ dir?: string; projects?: LocalProjectSummary[] }>(response);
  if (body === undefined || !Array.isArray(body.projects)) return notTheHandler;
  return { kind: "projects", dir: body.dir ?? "", projects: body.projects };
};

/** One project's files, with their text — `missing` when it is no longer a project. */
export const readLocalProject = async (id: string): Promise<ReadResult> => {
  const response = await call(projectPath(id));
  if (response === undefined) return { kind: "down" };
  if (response.status === 404) return { kind: "missing" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = await jsonOf<LocalProjectFiles>(response);
  if (body === undefined || typeof body.files !== "object" || body.files === null) return notTheHandler;
  return { kind: "project", project: { id: body.id ?? id, ...(typeof body.title === "string" ? { title: body.title } : {}), files: body.files } };
};

/** A file of `project` written with `content` — over one already there only with `overwrite`. */
export const writeLocalFile = async (project: string, path: string, content: string, overwrite = false): Promise<WriteResult> => {
  const response = await send("/files", "PUT", { project, path, content, overwrite });
  if (response === undefined) return { kind: "down" };
  if (response.status === 409) return { kind: "exists", path };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = await jsonOf<{ written?: string; created?: boolean }>(response);
  return { kind: "written", path: body?.written ?? path, created: body?.created === true };
};

/** Files of `project` deleted — all of them, or none when the server refuses one. */
export const deleteLocalFiles = async (project: string, paths: readonly string[]): Promise<DoneResult> => {
  const response = await send("/files", "DELETE", { project, paths });
  if (response === undefined) return { kind: "down" };
  return response.ok ? { kind: "done" } : { kind: "refused", message: await errorOf(response) };
};

/** A new project: its folder `id`, its `project.json` titled `title`, its files. `exists` when the name is taken. */
export const createLocalProject = async (id: string, title: string, files: ProjectFiles): Promise<CreateResult> => {
  const response = await send("/projects", "POST", { id, title, files });
  if (response === undefined) return { kind: "down" };
  if (response.status === 409) return { kind: "exists", id };
  return response.ok ? { kind: "created", id } : { kind: "refused", message: await errorOf(response) };
};

/** A project's title, in its `project.json`. */
export const renameLocalProject = async (id: string, title: string): Promise<DoneResult> => {
  const response = await send(projectPath(id), "PATCH", { title });
  if (response === undefined) return { kind: "down" };
  return response.ok ? { kind: "done" } : { kind: "refused", message: await errorOf(response) };
};

/** A project's folder moved to the path `to` (`team/starter`): `exists` when something is there already. */
export const moveLocalProject = async (id: string, to: string): Promise<MoveResult> => {
  const response = await send("/moves", "POST", { id, to });
  if (response === undefined) return { kind: "down" };
  if (response.status === 409) return { kind: "exists", to };
  return response.ok ? { kind: "moved", to } : { kind: "refused", message: await errorOf(response) };
};

/** A project's files and description deleted (its folder too, when nothing else is in it). */
export const deleteLocalProject = async (id: string): Promise<DoneResult> => {
  const response = await send(projectPath(id), "DELETE", {});
  if (response === undefined) return { kind: "down" };
  return response.ok ? { kind: "done" } : { kind: "refused", message: await errorOf(response) };
};

/** The client as one object: what the store is given (a test hands it another). */
export const localFolderClient = {
  list: listLocalProjects,
  read: readLocalProject,
  write: writeLocalFile,
  deleteFiles: deleteLocalFiles,
  create: createLocalProject,
  rename: renameLocalProject,
  move: moveLocalProject,
  deleteProject: deleteLocalProject,
};
export type LocalFolderClient = typeof localFolderClient;
