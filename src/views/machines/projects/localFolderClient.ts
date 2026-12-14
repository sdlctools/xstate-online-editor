/**
 * **The studio's side of the Local folder's storage** — the handler `yarn local`'s dev server mounts under
 * `/__xstate-online-editor/` (`plugins/localProjectsStorage.ts`, whose header has the routes' shapes), as a place's
 * storage (`ProjectSpaceBackend`, `spaceBackend.ts`): the same tree, the same answers as My projects' IndexedDB. Same
 * origin as the page, so the browser sends the page's own `Origin` and nothing else is needed. Every call answers in
 * words the store can act on — the dev server gone among them (`down`), the server's refusal with its reason
 * (`refused`) — and none throws. Ported from the MDX editor's `storageClient.ts` (`~/projects/react-mdx-blog`).
 *
 * Loaded only with the Local folder's store (`localFolderStore.ts`), only under `yarn local`: never in a build.
 */
import type { ProjectMeta } from "./projectMeta";
import type { DoneResult, ProjectSpaceBackend, ReadResult, Refused, TreeProject, TreeResult } from "./spaceBackend";

/** Where the dev server answers — `LOCAL_PREFIX` in `plugins/localProjectsStorage.ts`. */
export const LOCAL_STORAGE_URL = "/__xstate-online-editor";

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

/** A write's answer: done, `exists` (409), `missing` (404), refused (why), down. */
const doneOf = async (response: Response | undefined): Promise<DoneResult> => {
  if (response === undefined) return { kind: "down" };
  if (response.status === 409) return { kind: "exists" };
  if (response.status === 404) return { kind: "missing" };
  return response.ok ? { kind: "done" } : { kind: "refused", message: await errorOf(response) };
};

/** The tree: every folder that is no project, every project, and where the folder is on disk. */
export const localTree = async (): Promise<TreeResult> => {
  const response = await call("/tree");
  if (response === undefined) return { kind: "down" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = await jsonOf<{ dir?: string; folders?: string[]; projects?: TreeProject[] }>(response);
  if (body === undefined || !Array.isArray(body.projects) || !Array.isArray(body.folders)) return notTheHandler;
  return { kind: "tree", dir: body.dir ?? "", folders: body.folders, projects: body.projects };
};

/** One project's `project.json` and files, with their text — `missing` when it is no longer a project. */
export const readLocalProject = async (path: string): Promise<ReadResult> => {
  const response = await call(`/projects/${encodeURIComponent(path)}`);
  if (response === undefined) return { kind: "down" };
  if (response.status === 404) return { kind: "missing" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = await jsonOf<{ meta?: ProjectMeta; files?: Record<string, string>; folders?: string[] }>(response);
  if (body === undefined || typeof body.files !== "object" || body.files === null) return notTheHandler;
  const folders = Array.isArray(body.folders) ? body.folders.filter((folder) => typeof folder === "string") : [];
  return { kind: "project", project: { meta: body.meta ?? {}, files: body.files, ...(folders.length > 0 ? { folders } : {}) } };
};

/** The client as a place's storage: what the Local folder's store is given (a test hands it another). */
export const localFolderClient: ProjectSpaceBackend = {
  tree: localTree,
  read: readLocalProject,
  createProject: async (path, project) => doneOf(await send("/projects", "POST", { path, meta: project.meta, files: project.files, folders: project.folders ?? [] })),
  writeMeta: async (path, meta) => doneOf(await send("/meta", "PUT", { path, meta })),
  writeFile: async (path, file, text) => doneOf(await send("/files", "PUT", { project: path, path: file, content: text, overwrite: true })),
  deleteFiles: async (path, files) => doneOf(await send("/files", "DELETE", { project: path, paths: files })),
  writeFolders: async (path, folders) => doneOf(await send("/project-folders", "PUT", { project: path, folders })),
  createFolder: async (path) => doneOf(await send("/folders", "POST", { path })),
  move: async (from, to) => doneOf(await send("/moves", "POST", { from, to })),
  remove: async (path) => doneOf(await send("/entries", "DELETE", { path })),
};
