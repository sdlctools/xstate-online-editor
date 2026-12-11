import { describe, expect, it } from "vitest";

import { mainPathMeta } from "../linear/linearModel";
import { loadMachine } from "../machineData";
import { chartOf } from "../playground/chartModel";
import { compileMachine } from "../playground/compile";
import { settleMachineCode } from "../playground/examples";
import { exampleFiles } from "../../../test/exampleFiles";

/** The shipped examples' code, as on disk (`examples/`). */
const STARTER_CODE = exampleFiles("starter")["main.ts"];
const ORCHESTRATOR_CODE = exampleFiles("orchestrator")["main.ts"];
import { mapLayoutOf } from "./machineMap";
import { edgeText, eventLeadingTo, linkTexts, machineTreeOf, type MachineLink, type MachineTree } from "./machineTree";

/** A module — or a machine config written as JSON, made into one (`createMachine(<config>)`). */
const moduleOf = (code: string) =>
  code.trimStart().startsWith("{") ? `import { createMachine } from "xstate";\nexport const machine = createMachine(${code});` : code;

const compiled = (code: string) => {
  const result = compileMachine(moduleOf(code));
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value;
};

/** The tree as the Map tab builds it: the chart, and the root's `meta.mainPath`. */
const treeOf = (code: string) => {
  const { machine, chart } = compiled(code);
  return { chart, tree: machineTreeOf(chart, { mainPath: mainPathMeta(machine) }) };
};

/** Each state's name → its column and row. */
const placesOf = (tree: MachineTree) => {
  const layout = mapLayoutOf(tree.root);
  return Object.fromEntries(layout.order.map((node) => [node.key, [layout.points.get(node.id)!.x, layout.points.get(node.id)!.y]]));
};

const linksOf = (tree: MachineTree) =>
  tree.links.map((l) => `${tree.nodes.get(l.source)!.key} → ${tree.nodes.get(l.target)!.key}: ${l.label.join(" ")}`);

describe("a machine as a tree", () => {
  it("lays the starter's main line on the top row, the parent's children on a line below its column", () => {
    const { tree } = treeOf(STARTER_CODE);
    expect(tree.source).toBe("auto");
    expect(tree.mainLine).toEqual(["starter.Initial state", "starter.Another state", "starter.Parent state"]);
    expect(placesOf(tree)).toEqual({
      "Initial state": [0, 0],
      "Another state": [1, 0],
      "Parent state": [2, 0],
      // The main line's last state does not continue: its substates drop to the row below, one line.
      "Child state": [3, 1],
      "Another child state": [4, 1],
    });
    const layout = mapLayoutOf(tree.root);
    expect([layout.rows, layout.columns]).toEqual([2, 4]);
    // Each tree edge's transition, the substate line's included; the structural one into the first child has none.
    expect(edgeText(tree.nodes.get("starter.Another state")!)).toBe("next");
    expect(edgeText(tree.nodes.get("starter.Parent state")!)).toBe("next IF some condition");
    expect(edgeText(tree.nodes.get("starter.Parent state.Child state")!)).toBeNull();
    expect(edgeText(tree.nodes.get("starter.Parent state.Another child state")!)).toBe("next");
  });

  it("draws the starter's returns as links, not tree edges", () => {
    const { tree } = treeOf(STARTER_CODE);
    expect(linksOf(tree)).toEqual(["Another state → Initial state: next ELSE", "Parent state → Initial state: back"]);
  });

  it("writes one event per dashed arc: the first transition's, +N for the others between the same two states", () => {
    const { tree } = treeOf(STARTER_CODE);
    expect(linkTexts(tree.links).map(({ text }) => text)).toEqual(["next ELSE", "back"]);
    const link = (id: string, source: string, target: string, label: string[]): MachineLink => ({ id, source, target, label });
    const texts = linkTexts([
      link("a", "x", "y", ["go"]),
      link("b", "y", "x", ["back"]),
      link("c", "x", "y", ["again", "IF", "ready"]),
      link("d", "x", "y", ["more"]),
    ]);
    expect(texts.map(({ link: l, text }) => [l.id, text])).toEqual([
      ["a", "go +2"],
      ["b", "back"],
    ]);
  });

  it("nests the orchestrator's parallel regions a line each, and hangs failed from the state whose transition reaches it", () => {
    const { tree } = treeOf(ORCHESTRATOR_CODE);
    expect(tree.source).toBe("explicit");
    expect(tree.mainLine).toEqual(["orchestrator.idle", "orchestrator.working", "orchestrator.done"]);
    expect(placesOf(tree)).toEqual({
      idle: [0, 0],
      working: [1, 0],
      done: [2, 0],
      // The run region and its states, on one row under working.
      run: [2, 1],
      running: [3, 1],
      retrying: [4, 1],
      finished: [5, 1],
      // A branch: retrying's ELSE leads off the main path.
      failed: [5, 2],
      review: [2, 3],
      waiting: [3, 3],
      approved: [4, 3],
    });
    const failed = tree.nodes.get("orchestrator.failed")!;
    expect(failed.role).toBe("branch");
    expect(edgeText(failed)).toBe("always ELSE");
    expect(edgeText(tree.nodes.get("orchestrator.working")!)).toBe("start");
    expect(edgeText(tree.nodes.get("orchestrator.done")!)).toBe("done.state.orchestrator.working");
    expect(tree.nodes.get("orchestrator.working.run")!.role).toBe("sub");
    expect(linksOf(tree)).toEqual([
      "working → idle: cancel",
      "running → finished: done.actor.run",
      "retrying → running: always IF canRetry",
      "failed → idle: start over",
    ]);
  });

  it("draws Settle's issue machine as one row from its initial state, every other move a link", async () => {
    const def = (await loadMachine("issue-layer1"))!;
    const { tree } = treeOf(settleMachineCode(def));
    const keys = def.rules.states.map((s) => s.id);
    // The initial state (unknown, the rules' last) first, then the rules' states in order.
    expect(tree.mainLine.map((id) => tree.nodes.get(id)!.key)).toEqual(["unknown", ...keys.filter((k) => k !== "unknown")]);
    const layout = mapLayoutOf(tree.root);
    expect(layout.rows).toBe(1);
    expect(layout.columns).toBe(keys.length - 1);
    expect(edgeText(tree.nodes.get("layer1.ready")!)).toBe("always IF isTarget(ready)");
    // Ten states, each with nine transitions: nine on the line, the rest links.
    expect(tree.links).toHaveLength(10 * 9 - 9);
  });

  it("places a state reached only from a branch under that branch, and hangs what nothing reaches from the root", () => {
    const { tree } = treeOf(`{ "id": "m", "initial": "a", "states": {
      "a": { "on": { "go": "b", "oops": "x" } },
      "b": { "on": { "go": "c" } },
      "c": { "type": "final" },
      "x": { "on": { "worse": "y", "fixed": "b" } },
      "y": { "on": { "retry": "a" } },
      "z": {}
    } }`);
    expect(placesOf(tree)).toEqual({ a: [0, 0], b: [1, 0], c: [2, 0], x: [1, 1], y: [2, 1], z: [1, 2] });
    expect(tree.nodes.get("m.y")!.role).toBe("branch");
    expect(tree.nodes.get("m.z")!.role).toBe("unreached");
    expect(linksOf(tree)).toEqual(["x → b: fixed", "y → a: retry"]);
  });

  it("is the root alone for a machine with no states", () => {
    const { tree } = treeOf(`{ "id": "solo" }`);
    expect(tree.root.id).toBe("solo");
    expect(mapLayoutOf(tree.root).rows).toBe(1);
  });
});

describe("the event that leads to a state", () => {
  it("is a transition's event from an active state, when the actor takes it", () => {
    const { chart } = compiled(STARTER_CODE);
    const active = new Set(["starter", "starter.Initial state"]);
    expect(eventLeadingTo(chart, active, "starter.Another state", () => true)).toBe("next");
    expect(eventLeadingTo(chart, active, "starter.Another state", () => false)).toBeNull();
    // Nothing from here leads to Parent state; the state the machine is in is not a move.
    expect(eventLeadingTo(chart, active, "starter.Parent state", () => true)).toBeNull();
    expect(eventLeadingTo(chart, active, "starter.Initial state", () => true)).toBeNull();
    // Into a compound state by a transition to a state inside it counts.
    const inChild = new Set(["starter", "starter.Parent state", "starter.Parent state.Child state"]);
    expect(eventLeadingTo(chartOf(compiled(STARTER_CODE).machine), inChild, "starter.Initial state", () => true)).toBe("back");
  });
});
