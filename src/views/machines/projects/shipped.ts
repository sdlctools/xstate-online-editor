/**
 * **The shipped examples**: read-only projects the app comes with, cloned to be edited (`projectStore.ts`).
 *
 * - **On disk**: each folder of `app/examples/` is one (`examples/<id>/`): plain TypeScript files importing each
 *   other, `main.ts` the entry, and a `settle.json` saying what it is (`{ "title", "description"?, "group"? }`; a
 *   text is English as a string, or `{ "en": …, "he": … }`). The repo's `tsc` type-checks them
 *   (`examples/tsconfig.json`, part of `yarn build`), so they are files that work on disk, not strings that look
 *   like them. Read raw through `import.meta.glob`: each `settle.json` at once (the sidebar names them), the files
 *   when a project is opened.
 * - **Settle's machines**: each a project of one generated file, `main.ts` (`settleMachineCode`, from the machine's
 *   rules and config, `yarn machines`), not on disk.
 *
 * The list is grouped ({@link EXAMPLE_GROUPS}, named in both catalogs) and ordered by group, then by id; Settle's
 * machines come last, in their own group, in the machines' order.
 */
import type { LocalizedText } from "../../../lib/localizedText";
import type { MachineSummary } from "../engine";
import { loadMachine, MACHINES } from "../machineData";
import { ENTRY_FILE, orderedPaths, type ProjectFiles } from "./projectFiles";

/** The groups the examples sit in, in the sidebar's order, and each one's name in the catalogs. */
export const EXAMPLE_GROUPS = {
  runtimeV2: "machines.projects.groups.runtimeV2",
  runtimeV1: "machines.projects.groups.runtimeV1",
  basics: "machines.projects.groups.basics",
  orchestration: "machines.projects.groups.orchestration",
  settle: "machines.projects.groups.settle",
} as const;
export type ExampleGroupId = keyof typeof EXAMPLE_GROUPS;

const isGroupId = (value: unknown): value is ExampleGroupId => typeof value === "string" && Object.hasOwn(EXAMPLE_GROUPS, value);

/** The example Runtime v2 opens on at `/`. */
export const DEFAULT_PROJECT_ID = "runtime-v2";

/** The examples' ids before they were projects (`/examples/runtime-v2-draft`), and the project each became. */
export const LEGACY_EXAMPLE_IDS: Readonly<Record<string, string>> = {
  "runtime-v2-draft": "runtime-v2",
  "runtime-v1-draft": "runtime-v1",
};

/** A shipped project: what the sidebar shows (its title, group and files) and how its files are fetched. */
export type ShippedProject = {
  id: string;
  title: LocalizedText;
  description?: LocalizedText;
  group?: ExampleGroupId;
  /** Its files' paths: the entry first, then in path order. */
  files: readonly string[];
  /** Its files' text; `null` when they are gone (a Settle machine no longer generated). */
  load: () => Promise<ProjectFiles | null>;
};

/** What a `settle.json` says. */
export type ProjectMeta = Pick<ShippedProject, "title" | "description" | "group">;

/** A text of `settle.json`: a string is English; an object needs its `en`. */
const textOf = (value: unknown): LocalizedText | undefined => {
  if (typeof value === "string") return { en: value };
  if (typeof value !== "object" || value === null) return undefined;
  const { en, he } = value as { en?: unknown; he?: unknown };
  return typeof en === "string" ? { en, ...(typeof he === "string" ? { he } : {}) } : undefined;
};

/** A `settle.json`'s text → its meta; the folder's own name stands in for a title it lacks (or a file that isn't JSON). */
export function parseProjectMeta(text: string, id: string): ProjectMeta {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) raw = parsed as Record<string, unknown>;
  } catch {
    // Not JSON: the folder's name, no group.
  }
  const description = textOf(raw.description);
  return {
    title: textOf(raw.title) ?? { en: id },
    ...(description !== undefined ? { description } : {}),
    ...(isGroupId(raw.group) ? { group: raw.group } : {}),
  };
}

const groupRank = (group: ExampleGroupId | undefined) => (group === undefined ? -1 : Object.keys(EXAMPLE_GROUPS).indexOf(group));

/**
 * The projects of a folder tree read raw: `meta` is each `/examples/<id>/settle.json`'s text, `files` the loader of
 * each other file under `/examples/<id>/`. A folder without a `settle.json` is no project.
 */
export function shippedProjectsFrom(meta: Readonly<Record<string, string>>, files: Readonly<Record<string, () => Promise<string>>>): ShippedProject[] {
  const projectOf = (key: string) => /^\/examples\/([^/]+)\/(.+)$/.exec(key);
  const filesById = new Map<string, Map<string, () => Promise<string>>>();
  for (const [key, load] of Object.entries(files)) {
    const m = projectOf(key);
    if (m === null) continue;
    const own = filesById.get(m[1]) ?? new Map<string, () => Promise<string>>();
    own.set(m[2], load);
    filesById.set(m[1], own);
  }
  const projects = Object.entries(meta).flatMap(([key, text]): ShippedProject[] => {
    const m = projectOf(key);
    if (m === null) return [];
    const id = m[1];
    const own = filesById.get(id) ?? new Map<string, () => Promise<string>>();
    const paths = orderedPaths(own.keys());
    return [
      {
        id,
        ...parseProjectMeta(text, id),
        files: paths,
        load: async () => Object.fromEntries(await Promise.all(paths.map(async (path) => [path, await own.get(path)!()] as const))),
      },
    ];
  });
  return projects.sort((a, b) => groupRank(a.group) - groupRank(b.group) || a.id.localeCompare(b.id));
}

/** Settle's machines, each a project of its one generated file (`settleMachineCode`), titled by the machine (data). */
export const settleMachineProjects = (machines: readonly MachineSummary[]): ShippedProject[] =>
  machines.map((m) => ({
    id: `settle-${m.id}`,
    title: { en: m.title },
    group: "settle",
    files: [ENTRY_FILE],
    load: async () => {
      const [def, { settleMachineCode }] = await Promise.all([loadMachine(m.id), import("../playground/examples")]);
      return def === null ? null : { [ENTRY_FILE]: settleMachineCode(def) };
    },
  }));

// The folders, read raw: each project's `settle.json` now, its files when it is opened. `tsconfig.json` sits above
// the projects' folders, so it is none of theirs.
const META_TEXTS = import.meta.glob<string>("/examples/*/settle.json", { eager: true, query: "?raw", import: "default" });
const FILE_TEXTS = import.meta.glob<string>(["/examples/*/**/*.{ts,mts,js,mjs,json}", "!/examples/*/settle.json"], { query: "?raw", import: "default" });

/** Every shipped project, in the sidebar's order. */
export const SHIPPED_PROJECTS: readonly ShippedProject[] = [...shippedProjectsFrom(META_TEXTS, FILE_TEXTS), ...settleMachineProjects(MACHINES)];

/** A shipped project by id, or `undefined`. */
export const shippedProjectById = (id: string | undefined): ShippedProject | undefined => SHIPPED_PROJECTS.find((project) => project.id === id);
