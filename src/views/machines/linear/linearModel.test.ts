import { describe, expect, it } from "vitest";

import { loadMachine } from "../machineData";
import { chartOf } from "../playground/chartModel";
import { compileMachine } from "../playground/compile";
import { settleMachineCode } from "../playground/examples";
import { exampleFiles } from "../../../test/exampleFiles";

/** The shipped examples' code, as on disk (`examples/`). */
const STARTER_CODE = exampleFiles("starter")["main.ts"];
const ORCHESTRATOR_CODE = exampleFiles("orchestrator")["main.ts"];
import { linearModel, mainPathMeta, resolveMainPath } from "./linearModel";

/** A module — or a machine config written as JSON, made into one (`createMachine(<config>)`). */
const moduleOf = (code: string) =>
  code.trimStart().startsWith("{") ? `import { createMachine } from "xstate";\nexport const machine = createMachine(${code});` : code;

const machineOf = (code: string) => {
  const result = compileMachine(moduleOf(code));
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value.machine;
};

/** The model as the playground builds it: the chart, and the root's `meta.mainPath`. */
const modelOf = (code: string) => {
  const machine = machineOf(code);
  return linearModel(chartOf(machine), { mainPath: mainPathMeta(machine) });
};

const withoutMeta = (code: string) => code.replace(/\n {2}meta: \{ mainPath: [^\n]*\},/, "");

describe("the linear view's main path", () => {
  it("is automatic on the starter: the first transition each time, until no new state", () => {
    const model = modelOf(STARTER_CODE);
    expect(model.source).toBe("auto");
    // Another state's first candidate is the guarded one into Parent state; Parent state's back returns.
    expect(model.steps.map((s) => s.key)).toEqual(["Initial state", "Another state", "Parent state"]);
  });

  it("is the root's meta.mainPath when it is given (the orchestrator's), names, paths or ids", () => {
    const model = modelOf(ORCHESTRATOR_CODE);
    expect(model.source).toBe("explicit");
    expect(model.steps.map((s) => s.id)).toEqual(["orchestrator.idle", "orchestrator.working", "orchestrator.done"]);
    const chart = chartOf(machineOf(ORCHESTRATOR_CODE));
    expect(resolveMainPath(chart, { mainPath: ["orchestrator.idle", "working", "nowhere", "working.review"] }).ids).toEqual([
      "orchestrator.idle",
      "orchestrator.working",
      "orchestrator.working.review",
    ]);
  });

  it("is the states tagged main, in document order, when there is no meta", () => {
    const tagged = STARTER_CODE.replace('"Initial state": {', '"Initial state": {\n      tags: ["main"],').replace(
      '"Parent state": {',
      '"Parent state": {\n      tags: ["main"],',
    );
    const model = modelOf(tagged);
    expect(model.source).toBe("tags");
    expect(model.steps.map((s) => s.key)).toEqual(["Initial state", "Parent state"]);
    // Another state is now a branch of Initial state, returning to it (ELSE) and leading on to Parent state.
    const [initial] = model.steps;
    expect(initial.branches.map((b) => b.key)).toEqual(["Another state"]);
    expect(initial.branches[0].transitions.map((t) => [t.label.join(" "), t.returnTo])).toEqual([
      ["next IF some condition", "starter.Parent state"],
      ["next ELSE", "starter.Initial state"],
    ]);
  });

  it("is automatic on the orchestrator without its meta: idle, working, then done by working's onDone", () => {
    const model = modelOf(withoutMeta(ORCHESTRATOR_CODE));
    expect(model.source).toBe("auto");
    expect(model.steps.map((s) => s.key)).toEqual(["idle", "working", "done"]);
  });
});

describe("the linear view's steps, substates and branches", () => {
  it("labels each connector with the events to the next step", () => {
    const [initial, another, parent] = modelOf(STARTER_CODE).steps;
    expect(initial.next.map((e) => e.label)).toEqual([["next"]]);
    expect(another.next.map((e) => e.label)).toEqual([["next", "IF some condition"]]);
    expect(parent.next).toEqual([]);
  });

  it("puts a compound step's children under it, its returns as exits", () => {
    const [, another, parent] = modelOf(STARTER_CODE).steps;
    expect(parent.subs.map((s) => [s.key, s.depth])).toEqual([
      ["Child state", 1],
      ["Another child state", 1],
    ]);
    expect(parent.subs[0].transitions.map((t) => [t.label[0], t.targetKey])).toEqual([["next", "Another child state"]]);
    expect(parent.exits.map((e) => [e.label[0], e.to, e.targetKey])).toEqual([["back", "back", "Initial state"]]);
    expect(another.exits.map((e) => [e.label.join(" "), e.to])).toEqual([["next ELSE", "back"]]);
  });

  it("nests a parallel step's regions and their states, and hangs failed under working as a branch", () => {
    const model = modelOf(ORCHESTRATOR_CODE);
    const working = model.steps[1];
    expect(working.subs.map((s) => `${"-".repeat(s.depth)}${s.key}`)).toEqual([
      "-run",
      "--running",
      "--retrying",
      "--finished",
      "-review",
      "--waiting",
      "--approved",
    ]);
    expect(working.next.map((e) => e.label[0])).toEqual(["done.state.orchestrator.working"]);
    expect(working.exits.map((e) => [e.label[0], e.to, e.targetKey])).toEqual([["cancel", "back", "idle"]]);
    expect(working.branches.map((b) => b.key)).toEqual(["failed"]);
    expect(working.subs.find((s) => s.key === "running")!.actions.map((r) => r.event)).toEqual(["tick"]);
    expect(model.steps[0].actions.map((r) => r.event)).toEqual(["toggle slow", "toggle fail"]);
    const [failed] = working.branches;
    expect(failed.entries.map((e) => [e.sourceKey, e.label.join(" ")])).toEqual([["retrying", "always ELSE"]]);
    // Its own way out returns to the main path.
    expect(failed.transitions.map((t) => [t.label[0], t.returnTo])).toEqual([["start over", "orchestrator.idle"]]);
    expect(model.column["orchestrator.failed"]).toBe("orchestrator.working");
    expect(model.column["orchestrator.working.run.retrying"]).toBe("orchestrator.working");
  });

  it("groups a step's substates by level, each level's by the state they are in, the deepest level the model's", () => {
    const model = modelOf(ORCHESTRATOR_CODE);
    expect(model.depth).toBe(2);
    const [idle, working] = model.steps;
    expect(idle.levels).toEqual([]);
    expect(working.levels.map((l) => [l.depth, l.groups.map((g) => [g.parentKey, g.subs.map((s) => s.key)])])).toEqual([
      [1, [["working", ["run", "review"]]]],
      [
        2,
        [
          ["run", ["running", "retrying", "finished"]],
          ["review", ["waiting", "approved"]],
        ],
      ],
    ]);
    expect(modelOf(STARTER_CODE).depth).toBe(1);
  });

  it("places a state reached only from a branch under the column of the step that reaches the branch", () => {
    const code = `{ "id": "m", "initial": "a", "states": {
      "a": { "on": { "go": "b", "oops": "x" } },
      "b": { "on": { "go": "c" } },
      "c": { "type": "final" },
      "x": { "on": { "worse": "y", "fixed": "b" } },
      "y": { "on": { "retry": "a" } },
      "z": {}
    } }`;
    const model = modelOf(code);
    expect(model.steps.map((s) => s.key)).toEqual(["a", "b", "c"]);
    expect(model.steps[0].branches.map((b) => [b.key, b.via])).toEqual([
      ["x", null],
      ["y", "m.x"],
    ]);
    const [x, y] = model.steps[0].branches;
    expect(x.transitions.map((t) => [t.label[0], t.returnTo ?? null])).toEqual([
      ["worse", null],
      ["fixed", "m.b"],
    ]);
    expect(y.entries.map((e) => e.sourceKey)).toEqual(["x"]);
    expect(y.transitions.map((t) => t.returnTo)).toEqual(["m.a"]);
    // z is reached by nothing.
    expect(model.unplaced.map((b) => b.key)).toEqual(["z"]);
  });

  it("draws Settle's issue machine along the rules' states, every other move an exit", async () => {
    const def = (await loadMachine("issue-layer1"))!;
    const model = modelOf(settleMachineCode(def));
    expect(model.source).toBe("explicit");
    expect(model.steps.map((s) => s.key)).toEqual(def.rules.states.map((s) => s.id));
    expect(model.steps.slice(0, 4).map((s) => s.key)).toEqual(["ready", "in-progress", "in-review", "approved"]);
    expect(model.steps[0].next.map((e) => e.label)).toEqual([["always", "IF isTarget(in-progress)"]]);
    expect(model.steps.every((s) => s.branches.length === 0)).toBe(true);
    // FACTS on the root applies in any state.
    expect(model.global).toEqual([]);
    expect(model.globalActions.map((r) => r.event)).toEqual(["FACTS"]);
  });
});
