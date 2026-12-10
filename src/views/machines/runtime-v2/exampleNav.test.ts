import { describe, expect, it } from "vitest";

import { folderPath, navTree, type NavTreeNode } from "../../main/navTree";
import { MACHINES } from "../machineData";
import { EXAMPLE_FOLDERS, type ExampleEntry } from "../playground-tabs/exampleTree";
import { EXAMPLES_FOLDER_ID, exampleRoute, examplesNavBranch } from "./exampleNav";
import { runtimeV2ExampleEntries } from "./examples";

/** A node's shape: a folder as `{ id: [children] }`, a screen as its route. */
const shape = (nodes: readonly NavTreeNode[]): unknown[] =>
  nodes.map((node) => (node.kind === "folder" ? { [node.id]: shape(node.children ?? []) } : node.to));

const entry = (id: string, path: ExampleEntry["path"], title = id): ExampleEntry => ({ id, path, title, load: async () => id });

describe("the examples as a branch of the sidebar", () => {
  it("nests a folder per examples' folder under Examples, each example a route filed in its own, in the list's order", () => {
    const branch = examplesNavBranch([entry("a", ["basics"]), entry("b", ["orchestration", "settle"]), entry("c", ["orchestration"]), entry("d", [])]);
    expect(branch.folder).toMatchObject({ id: "examples", labelKey: "nav.folders.examples" });
    expect(branch.folder.children?.map((folder) => [folder.id, folder.labelKey, folder.keepFolder, folder.children?.map((sub) => sub.id)])).toEqual([
      ["examples/basics", EXAMPLE_FOLDERS.basics, true, []],
      ["examples/orchestration", EXAMPLE_FOLDERS.orchestration, true, ["examples/orchestration/settle"]],
    ]);
    expect(branch.items.map((item) => [item.to, item.folder])).toEqual([
      ["/examples/a", "examples/basics"],
      ["/examples/b", "examples/orchestration/settle"],
      ["/examples/c", "examples/orchestration"],
      ["/examples/d", "examples"],
    ]);
    // A title that is data is the item's label; its links keep the page's query.
    expect(branch.items[0]).toMatchObject({ labelKey: "nav.example", label: { en: "a" }, keepSearch: true });
  });

  it("is in the shipped tree beside Runtime v2, generated from Runtime v2's examples: their folders and items, in order", () => {
    const shipped = navTree();
    expect(shipped.map((node) => `${node.kind}:${node.id}`)).toEqual(["screen:/", `folder:${EXAMPLES_FOLDER_ID}`]);
    const examples = shipped[1];
    const entries = runtimeV2ExampleEntries(MACHINES);
    const routeOf = (id: string) => exampleRoute(id);
    expect(shape(examples.children ?? [])).toEqual([
      { "examples/runtimeV2": [routeOf("runtime-v2-draft")] },
      { "examples/runtime": [routeOf("runtime-v1-draft")] },
      { "examples/basics": [routeOf("starter")] },
      { "examples/orchestration": [routeOf("orchestrator")] },
      ...(MACHINES.length === 0 ? [] : [{ "examples/settle": MACHINES.map((m) => routeOf(`settle-${m.id}`)) }]),
    ]);
    // Every example once, as many as the list has.
    expect(shape(examples.children ?? []).flatMap((folder) => Object.values(folder as object).flat())).toHaveLength(entries.length);
    // The app's own examples are named by the catalog, under the folders' catalog names.
    expect(examples.children?.[0]).toMatchObject({ labelKey: EXAMPLE_FOLDERS.runtimeV2 });
    expect(examples.children?.[0].children?.[0]).toMatchObject({ kind: "screen", labelKey: "machines.runtimeV2.examples.draft", keepSearch: true });
    // Being on an example opens the chain down to it.
    expect(folderPath(routeOf("starter"))).toEqual(["examples", "examples/basics"]);
  });
});
