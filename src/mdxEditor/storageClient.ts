/**
 * **The MDX editor's side of its storage** — the handler Vite's dev server
 * mounts under `/__mdx-editor/` under `yarn mdx-editor`
 * (`plugins/mdxEditorStorage.ts`), which writes into
 * `src/views/blog/articles/`. Same origin as the editor, so the browser
 * sends the page's own `Origin` and nothing else is needed. Every call
 * answers in words the editor can act on — the dev server gone among them —
 * and none throws.
 */
import { pathFrom } from "./articleSources";

/** The command that runs the editor — what it tells the reader when nothing answers. */
export const EDITOR_COMMAND = "yarn mdx-editor";
/** Where the articles are written, from the checkout's root. */
export const ARTICLES_DIR = "src/views/blog/articles";
/** Where the dev server answers — `MDX_EDITOR_PREFIX` in `plugins/mdxEditorStorage.ts`. */
export const STORAGE_URL = "/__mdx-editor";

/** An article file's title, date and draft, from its frontmatter. */
export type ArticleFacts = { title?: string; date?: string; draft?: boolean };

/** A folder under `articles/` — `""` is the root — with its index's title, its `.mdx` and image files, each `.mdx`'s facts, and its other files. */
export type StorageFolder = { path: string; title?: string; files: string[]; articles?: Record<string, ArticleFacts>; others?: string[] };

/** What a write came to. */
export type WriteResult =
  | { kind: "written"; path: string; foldersCreated: string[] }
  /** Another file is there already: write again with `overwrite` to replace it. */
  | { kind: "exists"; path: string }
  /** The storage would not write it, and why. */
  | { kind: "refused"; message: string }
  /** Nothing answered — the dev server is gone. */
  | { kind: "down" };

/** What the reader is told when nothing answers. */
export const DOWN_WORDS = `The dev server is not answering — is ${EDITOR_COMMAND} still running?`;

const errorOf = async (response: Response): Promise<string> => {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string") return body.error;
  } catch {
    // Not the handler's JSON — the status will do.
  }
  return `The dev server answered ${response.status}.`;
};

/** A JSON request to the storage; `undefined` when nothing answered. */
const call = async (path: string, init?: RequestInit): Promise<Response | undefined> => {
  try {
    return await fetch(`${STORAGE_URL}${path}`, init);
  } catch {
    return undefined;
  }
};

/** The Blog's folders, as the storage finds them on disk — or that nothing answers, or what it refused. */
export const listStorageFolders = async (): Promise<{ kind: "folders"; folders: StorageFolder[] } | { kind: "down" } | { kind: "refused"; message: string }> => {
  const response = await call("/folders");
  if (response === undefined) return { kind: "down" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = (await response.json()) as { folders?: StorageFolder[] };
  return { kind: "folders", folders: body.folders ?? [] };
};

/**
 * `path` (under `articles/`: `.mdx` or an image) written with `content` —
 * an image's bytes as base64 (`encoding`) — over a file already there only
 * with `overwrite`.
 */
export const writeStorageFile = async (path: string, content: string, overwrite = false, encoding?: "base64"): Promise<WriteResult> => {
  const response = await call("/files", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, content, overwrite, ...(encoding === undefined ? {} : { encoding }) }),
  });
  if (response === undefined) return { kind: "down" };
  if (response.status === 409) return { kind: "exists", path };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = (await response.json()) as { written?: string; foldersCreated?: string[] };
  return { kind: "written", path: body.written ?? path, foldersCreated: body.foldersCreated ?? [] };
};

/** A file of the articles folder that git has not got as it is: new, changed, deleted or renamed. */
export type GitFile = { path: string; state: "new" | "changed" | "deleted" | "renamed"; bytes?: number };

/** A file's state, in words. */
export const GIT_STATE_WORDS: Readonly<Record<GitFile["state"], string>> = {
  new: "not in git yet",
  changed: "changed since the last commit",
  deleted: "deleted, not committed",
  renamed: "renamed, not committed",
};

/** What git has not got of the articles folder — or that it cannot say, or that nothing answers. */
export type GitStatus = { kind: "status"; branch: string; files: GitFile[] } | { kind: "unavailable"; reason: string } | { kind: "down" };

/** The articles folder's git status — read only. */
export const readGitStatus = async (): Promise<GitStatus> => {
  const response = await call("/git-status");
  if (response === undefined) return { kind: "down" };
  if (!response.ok) return { kind: "unavailable", reason: await errorOf(response) };
  const body = (await response.json()) as { available?: boolean; branch?: string; files?: GitFile[]; reason?: string };
  return body.available === true ? { kind: "status", branch: body.branch ?? "", files: body.files ?? [] } : { kind: "unavailable", reason: body.reason ?? "git could not say." };
};

/** The folders (under articles/, `""` its root) holding a file git has not got — and every folder above one. */
export const unsyncedFoldersOf = (files: readonly GitFile[]): ReadonlySet<string> => {
  const folders = new Set<string>();
  for (const { path } of files) {
    const parts = path.split("/").slice(0, -1);
    folders.add("");
    for (let depth = 1; depth <= parts.length; depth += 1) folders.add(parts.slice(0, depth).join("/"));
  }
  return folders;
};

/**
 * The references that would not be there from `folder` — each read as the
 * build reads it, from the folder the file is saved in. Saved anyway, the
 * Blog's build (and the dev server) would refuse the article.
 */
export const missingReferences = (references: readonly string[], folder: string, folders: readonly StorageFolder[]): string[] =>
  references.filter((reference) => {
    const path = pathFrom(folder, reference);
    if (path === undefined) return true;
    const parts = path.split("/");
    const name = parts.pop() ?? "";
    return folders.find((candidate) => candidate.path === parts.join("/"))?.files.includes(name) !== true;
  });

/** The articles importing an image (a path under `articles/`) — `undefined` when the storage cannot say. */
export const readImporters = async (path: string): Promise<string[] | undefined> => {
  const response = await call(`/importers?path=${encodeURIComponent(path)}`);
  if (response === undefined || !response.ok) return undefined;
  try {
    return ((await response.json()) as { importers?: string[] }).importers ?? [];
  } catch {
    return undefined;
  }
};

/** Files under `articles/`, and folders with everything in them, deleted — all of them, or none when the storage refuses one. */
export const deleteStorageFiles = async (
  paths: readonly string[],
  folders: readonly string[] = [],
): Promise<{ kind: "deleted"; paths: string[]; folders: string[] } | { kind: "refused"; message: string } | { kind: "down" }> => {
  const response = await call("/files", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths, folders }) });
  if (response === undefined) return { kind: "down" };
  if (!response.ok) return { kind: "refused", message: await errorOf(response) };
  const body = (await response.json()) as { deleted?: string[]; deletedFolders?: string[] };
  return { kind: "deleted", paths: body.deleted ?? [], folders: body.deletedFolders ?? [] };
};

/** A file's bytes as base64 — how an image travels to the storage. */
export const base64Of = async (file: Blob): Promise<string> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(binary);
};

/** A size in words — `812 B`, `4.0 KB`, `5.2 MB`. */
export const sizeOf = (bytes: number): string =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
