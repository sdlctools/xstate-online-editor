import { describe, expect, it } from "vitest";

import i18n from "../../../i18n";
import { EXAMPLE_FOLDERS, exampleEntries, exampleTrailOf, exampleTree, type ExampleEntry } from "./exampleTree";

const entry = (id: string, path: ExampleEntry["path"]): ExampleEntry => ({ id, path, title: id, load: async () => id });

describe("the examples' tree", () => {
  it("puts each example in its folder, folders in the order they first appear, nested folders under their parent", () => {
    const tree = exampleTree([entry("a", ["basics"]), entry("b", ["orchestration", "settle"]), entry("c", ["orchestration"]), entry("d", []), entry("e", ["basics"])]);
    const shape = (nodes: typeof tree): unknown[] => nodes.map((node) => (node.kind === "folder" ? { [node.id]: shape(node.children) } : node.id));
    expect(shape(tree)).toEqual([
      { basics: ["a", "e"] },
      { orchestration: [{ "orchestration/settle": ["b"] }, "c"] },
      "d",
    ]);
  });

  it("ships the Playground's two examples and one per Settle machine, each folder named in both catalogs, the code loaded when picked", async () => {
    const entries = exampleEntries([{ id: "m1", title: "Machine one", states: 1, rules: 1, cases: 1, traces: 1 }]);
    expect(entries.map((e) => [e.id, e.path])).toEqual([
      ["starter", ["basics"]],
      ["orchestrator", ["orchestration"]],
      ["settle-m1", ["settle"]],
    ]);
    const t = (key: string) => i18n.t(key);
    expect(exampleTrailOf(entries[2], t)).toBe("Settle machines / Machine one");
    expect(await entries[0].load()).toContain("createMachine");
    // A machine that is not generated has no code to load.
    expect(await entries[2].load()).toBeNull();
    for (const key of Object.values(EXAMPLE_FOLDERS)) {
      expect(i18n.exists(key, { lng: "en" })).toBe(true);
      expect(i18n.exists(key, { lng: "he" })).toBe(true);
    }
  });
});
