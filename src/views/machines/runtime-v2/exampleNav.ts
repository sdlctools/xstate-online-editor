import type { SvgIconComponent } from "@mui/icons-material";
import AccountTreeRoundedIcon from "@mui/icons-material/AccountTreeRounded";
import DataObjectRoundedIcon from "@mui/icons-material/DataObjectRounded";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";

import type { NavBranch } from "../../main/navBranches";
import type { NavFolder } from "../../main/navFolders";
import type { NavItem } from "../../main/navItems";
import { MACHINES } from "../machineData";
import { EXAMPLE_FOLDERS, exampleTree, type ExampleEntry, type ExampleTreeNode } from "../playground-tabs/exampleTree";
import { runtimeV2ExampleEntries } from "./examples";

/** The shell's Examples folder: its id, and the prefix of its sub-folders' ids (`examples/basics`). */
export const EXAMPLES_FOLDER_ID = "examples";

/** An example's own address: Runtime v2 with that example loaded (`routes.tsx`, `RuntimeV2Main`). */
export const exampleRoute = (id: string) => `/examples/${encodeURIComponent(id)}`;

/** A shell folder id for the examples' folder `id` (its path, `orchestration/runs`), under the Examples folder. */
const navFolderIdOf = (id: string) => `${EXAMPLES_FOLDER_ID}/${id}`;

/** An example as a screen of the shell's sidebar, filed under `folder`: a link to its route, keeping the page's query. */
const itemOf = (entry: ExampleEntry, folder: string, icon: SvgIconComponent): NavItem => ({
  to: exampleRoute(entry.id),
  // The app's own examples are named by the catalog; a Settle machine by its title, data written in English.
  ...(entry.titleKey !== undefined ? { labelKey: entry.titleKey } : { labelKey: "nav.example", label: { en: entry.title } }),
  icon,
  folder,
  keepSearch: true,
});

/**
 * **The examples as a branch of the shell's sidebar**: an Examples folder holding the examples' folders (Runtime v2,
 * Runtime v1, Basics, Orchestration, Settle machines), nested as `exampleTree` nests them and in its order, each
 * example a link to its route. Every sub-folder stays a folder even with one example in it (`keepFolder`), as the
 * examples' tree draws it. Built from `entries` (Runtime v2's list by default), so a new example is one entry there.
 */
export function examplesNavBranch(entries: readonly ExampleEntry[] = runtimeV2ExampleEntries(MACHINES)): NavBranch {
  const items: NavItem[] = [];
  const foldersOf = (nodes: readonly ExampleTreeNode[], parent: string): NavFolder[] =>
    nodes.flatMap((node) => {
      if (node.kind === "example") {
        items.push(itemOf(node.entry, parent, DataObjectRoundedIcon));
        return [];
      }
      const id = navFolderIdOf(node.id);
      return [{ id, labelKey: EXAMPLE_FOLDERS[node.folder], icon: FolderRoundedIcon, keepFolder: true, children: foldersOf(node.children, id) }];
    });
  const children = foldersOf(exampleTree(entries), EXAMPLES_FOLDER_ID);
  return { folder: { id: EXAMPLES_FOLDER_ID, labelKey: "nav.folders.examples", icon: AccountTreeRoundedIcon, children }, items };
}
