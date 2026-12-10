/**
 * **The examples, arranged in folders** — what the tabbed Playground's Examples sidebar draws as a tree (and its
 * Code tab's menu lists). The code itself is the Playground's (`playground/examples.ts`, as it is); this module only
 * says where each example sits.
 *
 * Adding an example is one entry in {@link exampleEntries}: its id, its folder path (folder ids, outermost first —
 * nested folders are fine, `["orchestration", "runs"]`), its title and its code. A new folder id is also a name in
 * {@link EXAMPLE_FOLDERS} and in both catalogs (`machines.playgroundTabs.examples.folders`): folder names are
 * chrome; an example's title is data unless it is the app's own (`titleKey`).
 */
import type { MachineSummary } from "../engine";
import { loadMachine } from "../machineData";
import { ORCHESTRATOR_CODE, settleMachineCode, STARTER_CODE } from "../playground/examples";

/** Every folder an example can sit in, and its name's catalog key. */
export const EXAMPLE_FOLDERS = {
  basics: "machines.playgroundTabs.examples.folders.basics",
  orchestration: "machines.playgroundTabs.examples.folders.orchestration",
  settle: "machines.playgroundTabs.examples.folders.settle",
  // Runtime v1's own (`../runtime-v1/examples.ts`); the tabbed Playground lists nothing in it.
  runtime: "machines.playgroundTabs.examples.folders.runtime",
  // Runtime v2's own (`../runtime-v2/examples.ts`).
  runtimeV2: "machines.playgroundTabs.examples.folders.runtimeV2",
} as const;
export type ExampleFolderId = keyof typeof EXAMPLE_FOLDERS;

/** One example: where it sits, what it is called, and its code — at hand, or loaded when picked. */
export type ExampleEntry = {
  id: string;
  /** Its folders, outermost first; empty for an example at the top. */
  path: readonly ExampleFolderId[];
} & ({ titleKey: string; title?: undefined } | { title: string; titleKey?: undefined }) &
  ({ code: string; load?: undefined } | { load: () => Promise<string | null>; code?: undefined });

/** The examples, in the order the tree lists them: the Playground's two, then one per Settle machine. */
export const exampleEntries = (machines: readonly MachineSummary[]): ExampleEntry[] => [
  { id: "starter", path: ["basics"], titleKey: "machines.playground.code.exampleStarter", code: STARTER_CODE },
  { id: "orchestrator", path: ["orchestration"], titleKey: "machines.playground.code.exampleOrchestrator", code: ORCHESTRATOR_CODE },
  ...machines.map(
    (m): ExampleEntry => ({
      id: `settle-${m.id}`,
      path: ["settle"],
      title: m.title,
      load: async () => {
        const def = await loadMachine(m.id);
        return def === null ? null : settleMachineCode(def);
      },
    }),
  ),
];

/** A node of the examples' tree: a folder (its id is its path, `orchestration/runs`) or an example. */
export type ExampleTreeNode =
  | { kind: "folder"; id: string; folder: ExampleFolderId; children: ExampleTreeNode[] }
  | { kind: "example"; id: string; entry: ExampleEntry };

/** The id of the folder at `path` — the path itself, so two folders of one name under different parents differ. */
export const folderIdOf = (path: readonly ExampleFolderId[]) => `folder:${path.join("/")}`;

/**
 * **The entries as a tree**: a folder per distinct path prefix, each listing its sub-folders and examples in the
 * order they first appear among the entries.
 */
export function exampleTree(entries: readonly ExampleEntry[]): ExampleTreeNode[] {
  const root: ExampleTreeNode[] = [];
  const folders = new Map<string, ExampleTreeNode[]>();
  for (const entry of entries) {
    let level = root;
    entry.path.forEach((folder, depth) => {
      const id = folderIdOf(entry.path.slice(0, depth + 1));
      let children = folders.get(id);
      if (children === undefined) {
        children = [];
        folders.set(id, children);
        level.push({ kind: "folder", id, folder, children });
      }
      level = children;
    });
    level.push({ kind: "example", id: entry.id, entry });
  }
  return root;
}

/** Every folder's id in the tree — the sidebar opens them all at first. */
export const folderIdsOf = (nodes: readonly ExampleTreeNode[]): string[] =>
  nodes.flatMap((node) => (node.kind === "folder" ? [node.id, ...folderIdsOf(node.children)] : []));

/** An example's title in the reader's words: the catalog's for the app's own, the data's as written otherwise. */
export const exampleTitleOf = (entry: ExampleEntry, t: (key: string) => string) => (entry.titleKey !== undefined ? t(entry.titleKey) : entry.title);

/** An example named with its folders ("Basics / Starter…"), for a flat list of them all (a menu). */
export const exampleTrailOf = (entry: ExampleEntry, t: (key: string) => string) =>
  [...entry.path.map((folder) => t(EXAMPLE_FOLDERS[folder])), exampleTitleOf(entry, t)].join(" / ");
