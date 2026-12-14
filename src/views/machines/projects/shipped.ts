/**
 * **The shipped examples**: read-only projects the app comes with, cloned to be edited (`transfer.ts`).
 *
 * - **On disk**, `examples/` is a tree as every place's is (`projectPaths.ts`): folders (`basics/`, `runtime-v2/`)
 *   and projects — a folder holding `project.json` (`{ "title", "description"? }`, `projectMeta.ts`; a text is English
 *   as a string, or `{ "en": …, "he": … }`) — of plain TypeScript files importing each other, `main.ts` the entry.
 *   The repo's `tsc` type-checks them (`examples/tsconfig.json`, part of `yarn build`), so they are files that work on
 *   disk, not strings that look like them. Read raw through `import.meta.glob`: each `project.json` at once (the
 *   sidebar names them), the files when a project is opened.
 * - **Its path is its id** (`basics/starter`), and its address (`/examples/basics/starter/main.ts`). Addresses from
 *   before (`/examples/starter`, `/examples/runtime-v2-draft`) go to their project's ({@link LEGACY_EXAMPLE_IDS}).
 *
 * The list is in path order; the sidebar draws the folders by name.
 */
import type { LocalizedText } from "../../../lib/localizedText";
import { orderedPaths, type ProjectFiles } from "./projectFiles";
import { descriptionOf, metaFromText, titleOf, type ProjectMeta } from "./projectMeta";
import { META_FILE, parentPath } from "./projectPaths";

/** The example Runtime v2 opens on at `/`. */
export const DEFAULT_PROJECT_ID = "runtime-v2/draft";

/**
 * The examples' ids from before they were in folders (`starter`), and from before they were projects
 * (`runtime-v2-draft`): the path each has now. An address naming one goes to its project; a clone made from one
 * records the path (`idbBackend.ts`' migration).
 */
export const LEGACY_EXAMPLE_IDS: Readonly<Record<string, string>> = {
  "runtime-v2-draft": "runtime-v2/draft",
  "runtime-v1-draft": "runtime-v1/draft",
  "runtime-v2": "runtime-v2/draft",
  "runtime-v1": "runtime-v1/draft",
  starter: "basics/starter",
  orchestrator: "orchestration/orchestrator",
};

/** A shipped project: what the sidebar shows (its path, title and files) and how its files are fetched. */
export type ShippedProject = {
  /** Its path among the examples (`basics/starter`). */
  id: string;
  title: LocalizedText;
  description?: LocalizedText;
  /** Its `project.json`, as it is. */
  meta: ProjectMeta;
  /** Its files' paths: the entry first, then in path order. */
  files: readonly string[];
  /** Its files' text. */
  load: () => Promise<ProjectFiles>;
};

/** The examples' folders: every folder on the way to a project (`basics`, `runtime-v2`). */
export const foldersOf = (projects: readonly { id: string }[]): string[] => {
  const folders = new Set<string>();
  for (const project of projects) for (let up = parentPath(project.id); up !== ""; up = parentPath(up)) folders.add(up);
  return [...folders].sort((a, b) => a.localeCompare(b));
};

/**
 * The projects of a folder tree read raw: `meta` is each `/examples/<path>/project.json`'s text, `files` the loader of
 * each other file under `/examples/`. A file belongs to the project whose folder it is in (never a project in a
 * project); a folder without a `project.json` is no project.
 */
export function shippedProjectsFrom(meta: Readonly<Record<string, string>>, files: Readonly<Record<string, () => Promise<string>>>): ShippedProject[] {
  const metaKey = new RegExp(`^/examples/(.+)/${META_FILE.replace(".", "\\.")}$`);
  const found = Object.keys(meta)
    .map((key) => metaKey.exec(key)?.[1])
    .filter((id): id is string => id !== undefined);
  // Never a project in a project: a project.json in a project's own folder is one of its files.
  const ids = found.filter((id) => !found.some((other) => other !== id && id.startsWith(`${other}/`)));
  const filesById = new Map<string, Map<string, () => Promise<string>>>();
  for (const [key, load] of Object.entries(files)) {
    const id = ids.find((candidate) => key.startsWith(`/examples/${candidate}/`));
    if (id === undefined) continue;
    const own = filesById.get(id) ?? new Map<string, () => Promise<string>>();
    own.set(key.slice(`/examples/${id}/`.length), load);
    filesById.set(id, own);
  }
  return ids
    .map((id): ShippedProject => {
      const own = filesById.get(id) ?? new Map<string, () => Promise<string>>();
      const paths = orderedPaths(own.keys());
      const parsed = metaFromText(meta[`/examples/${id}/${META_FILE}`]);
      const description = descriptionOf(parsed);
      return {
        id,
        title: titleOf(parsed, id),
        ...(description !== undefined ? { description } : {}),
        meta: parsed,
        files: paths,
        load: async () => Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await own.get(path)!()] as const))),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

// The tree, read raw: each project's `project.json` now, its files when it is opened. `tsconfig.json` sits above the
// projects' folders, so it is none of theirs.
const META_TEXTS = import.meta.glob<string>("/examples/**/project.json", { eager: true, query: "?raw", import: "default" });
const FILE_TEXTS = import.meta.glob<string>(["/examples/**/*.{ts,mts,js,mjs,json}", "!/examples/**/project.json", "!/examples/tsconfig.json"], {
  query: "?raw",
  import: "default",
});

/** Every shipped project, in path order. */
export const SHIPPED_PROJECTS: readonly ShippedProject[] = shippedProjectsFrom(META_TEXTS, FILE_TEXTS);

/** The examples' folders. */
export const SHIPPED_FOLDERS: readonly string[] = foldersOf(SHIPPED_PROJECTS);

/** A shipped project by its path, or `undefined`. */
export const shippedProjectById = (id: string | undefined): ShippedProject | undefined => SHIPPED_PROJECTS.find((project) => project.id === id);
