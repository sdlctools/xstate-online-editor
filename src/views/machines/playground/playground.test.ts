import { describe, expect, it } from "vitest";
import ELK from "elkjs/lib/elk.bundled.js";

import { exampleFiles } from "../../../test/exampleFiles";
import { loadMachine } from "../machineData";
import type { ProjectFiles } from "../projects/projectFiles";
import { activeIds, eventText, eventsOf, valueText } from "./chartModel";
import { layoutChart, elkGraphOf } from "./chartLayout";
import { compileMachine, compileProject, type Compiled } from "./compile";
import { settleMachineCode } from "./examples";
import { PlaygroundSession } from "./session";

/** The shipped examples' code, as on disk (`examples/`). */
const STARTER_CODE = exampleFiles("starter")["main.ts"];
const ORCHESTRATOR_CODE = exampleFiles("orchestrator")["main.ts"];

/** A module's machine — or a machine config written as JSON, made into one (`createMachine(<config>)`). */
const compiled = (code: string | ProjectFiles): Compiled => {
  const result =
    typeof code !== "string"
      ? compileProject(code)
      : compileMachine(code.trimStart().startsWith("{") ? `import { createMachine } from "xstate";\nexport const machine = createMachine(${code});` : code);
  if (!result.ok) throw new Error(`expected a machine: ${result.error.message}`);
  return result.value;
};

describe("the playground's compile step", () => {
  it("takes a module as Stately exports it: TypeScript, the xstate import, the exported machine", () => {
    const { machine } = compiled(STARTER_CODE);
    expect(machine.id).toBe("starter");
    expect(Object.keys(machine.root.states)).toEqual(["Initial state", "Another state", "Parent state"]);
  });

  it("takes the first export that is a machine when none is named machine, and a payloads export", () => {
    const code = `import { createMachine } from "xstate";
export const other = 1;
export const toggle = createMachine({ id: "toggle", initial: "off", states: { off: { on: { flip: "on" } }, on: {} } });
export const payloads = { flip: { by: "hand" } };`;
    const { machine, payloads } = compiled(code);
    expect(machine.id).toBe("toggle");
    expect(payloads).toEqual({ flip: { by: "hand" } });
  });

  it("takes a project of files: the entry's machine, built from what it imports", () => {
    const { machine, payloads } = compiled({
      "main.ts": 'import { createMachine } from "xstate";\nimport { states } from "./states";\nexport const machine = createMachine({ id: "light", initial: "green", states });\nexport { payloads } from "./payloads";',
      "states.ts": 'export const states = { green: { on: { TIMER: "yellow" } }, yellow: {} };',
      "payloads.ts": "export const payloads = { TIMER: { ms: 10 } };",
    });
    expect(machine.id).toBe("light");
    expect(payloads).toEqual({ TIMER: { ms: 10 } });
  });

  it("reports a TypeScript syntax error with its file, line and column", () => {
    const result = compileMachine('import { setup } from "xstate";\n\nexport const machine = setup({}).createMachine({ id: "x" ;\n');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.kind).toBe("raw");
    expect(result.error.file).toBe("main.ts");
    expect(result.error.line).toBe(3);
    expect(result.error.column).toBeGreaterThan(1);
  });

  it("reports a run-time error in the module with its line, and names a module it can't import", () => {
    const thrown = compileMachine('import { setup } from "xstate";\nconst x = 1;\nthrow new Error("no");\n');
    expect(thrown).toMatchObject({ ok: false, error: { kind: "raw", message: "no", file: "main.ts", line: 3 } });
    expect(compileMachine('import lodash from "lodash";\nexport const machine = lodash;')).toMatchObject({ ok: false, error: { kind: "badImport", module: "lodash" } });
    expect(compileMachine("export const machine = 1;")).toMatchObject({ ok: false, error: { kind: "noMachine", file: "main.ts" } });
    expect(compileMachine("  ")).toMatchObject({ ok: false, error: { kind: "empty" } });
    expect(compileProject({ "machine.ts": "" })).toMatchObject({ ok: false, error: { kind: "noEntry", file: "main.ts" } });
  });

  it("fails on a transition to a state that isn't there", () => {
    const result = compileMachine('import { createMachine } from "xstate";\nexport const machine = createMachine({ id: "x", initial: "a", states: { a: { on: { go: "nowhere" } } } });');
    expect(result).toMatchObject({ ok: false, error: { kind: "raw", file: "main.ts" } });
  });

  it("compiles the orchestrator and every Settle machine", async () => {
    expect(compiled(ORCHESTRATOR_CODE).machine.id).toBe("orchestrator");
    const def = (await loadMachine("issue-layer1"))!;
    const settle = compiled(settleMachineCode(def));
    expect(settle.machine.id).toBe(def.config.id);
    expect(Object.keys(settle.payloads)).toEqual(["FACTS"]);
  });
});

describe("the chart model", () => {
  it("reads the starter's states: kinds, parents, initial markers", () => {
    const { chart } = compiled(STARTER_CODE);
    expect(chart.rootId).toBe("starter");
    const byKey = Object.fromEntries(chart.nodes.map((n) => [n.key, n]));
    expect(byKey["starter"]).toMatchObject({ kind: "compound", parent: null });
    expect(byKey["Initial state"]).toMatchObject({ kind: "atomic", parent: "starter", initial: true });
    expect(byKey["Another state"]).toMatchObject({ initial: false });
    expect(byKey["Parent state"]).toMatchObject({ kind: "compound", children: ["starter.Parent state.Child state", "starter.Parent state.Another child state"] });
    expect(byKey["Child state"]).toMatchObject({ initial: true, parent: "starter.Parent state" });
  });

  it("draws a labelled edge per transition: IF the guard, then ELSE", () => {
    const { chart } = compiled(STARTER_CODE);
    const edges = chart.edges.map((e) => [e.source.replace("starter.", ""), e.target.replace("starter.", ""), e.label.join(" ")]);
    expect(edges).toEqual([
      ["Initial state", "Another state", "next"],
      ["Another state", "Parent state", "next IF some condition"],
      ["Another state", "Initial state", "next ELSE"],
      ["Parent state", "Initial state", "back"],
      ["Parent state.Child state", "Parent state.Another child state", "next"],
    ]);
    expect(chart.userEvents).toEqual(["next", "back"]);
  });

  it("labels delays, always, done; lists invoked actors and actions-only transitions in the box", () => {
    const { chart } = compiled(ORCHESTRATOR_CODE);
    const labels = chart.edges.map((e) => e.label.join(" "));
    expect(labels).toEqual(expect.arrayContaining(["after timeout", "always IF canRetry", "always ELSE", "done.actor.run", "error.actor.run", "cancel"]));
    const running = chart.nodes.find((n) => n.key === "running")!;
    expect(running.rows.map((r) => r.text)).toEqual(["invoke / fakeRun #run", "invoke / heartbeat", "tick / countTick"]);
    expect(running.rows[2].event).toBe("tick");
    expect(chart.nodes.find((n) => n.key === "run")).toMatchObject({ region: true });
    expect(chart.nodes.find((n) => n.key === "working")).toMatchObject({ kind: "parallel" });
    expect(chart.nodes.find((n) => n.key === "done")).toMatchObject({ kind: "final" });
    expect(eventText("xstate.after.2000.x.y")).toBe("after 2s");
    expect(eventText("xstate.init")).toBe("init");
  });

  it("finds the active states and the events they take", () => {
    const { machine } = compiled(STARTER_CODE);
    const value = { "Parent state": "Child state" };
    expect(activeIds(machine, value)).toEqual(["starter", "starter.Parent state", "starter.Parent state.Child state"]);
    expect(eventsOf(machine, activeIds(machine, value))).toEqual(["next", "back"]);
    expect(valueText(value)).toBe('{"Parent state":"Child state"}');
  });
});

describe("a simulation session", () => {
  const started = (session: PlaygroundSession) => {
    session.start();
    return session;
  };

  it("logs init, then each event and the state it led to", () => {
    const session = started(new PlaygroundSession(compiled(STARTER_CODE).machine));
    session.send({ type: "next" });
    session.send({ type: "next" });
    expect(session.entries.map((e) => `${e.n}. ${e.event} → ${valueText(e.value!)}`)).toEqual([
      "1. init → Initial state",
      "2. next → Another state",
      '3. next → {"Parent state":"Child state"}',
    ]);
    expect(session.can({ type: "back" })).toBe(true);
    session.stop();
  });

  it("goes back by replaying every event but the last, and resets to the start", () => {
    const first = started(new PlaygroundSession(compiled(STARTER_CODE).machine));
    first.send({ type: "next" });
    first.send({ type: "next" });
    first.stop();
    const back = started(first.back());
    expect(back.snapshot!.value).toBe("Another state");
    expect(back.entries).toHaveLength(2);
    expect(back.snapshot!.context).toEqual({ count: 1 });
    back.stop();
    const reset = started(back.reset());
    expect(reset.snapshot!.value).toBe("Initial state");
    expect(reset.eventsSent).toHaveLength(0);
    reset.stop();
  });

  it("saves a snapshot and restores it into a new actor", () => {
    const session = started(new PlaygroundSession(compiled(STARTER_CODE).machine));
    session.send({ type: "next" });
    session.send({ type: "next" });
    const saved = JSON.parse(JSON.stringify(session.persisted()));
    session.stop();
    const restored = started(new PlaygroundSession(compiled(STARTER_CODE).machine).restore(saved));
    expect(restored.snapshot!.value).toEqual({ "Parent state": "Child state" });
    expect(restored.snapshot!.context).toEqual({ count: 1 });
    expect(restored.entries[0].event).toBe("restore");
    restored.send({ type: "back" });
    expect(restored.snapshot!.value).toBe("Initial state");
    restored.stop();
  });

  it("runs a Settle machine on FACTS, deciding by the repository's evaluator", async () => {
    const def = (await loadMachine("issue-layer1"))!;
    const { machine, payloads } = compiled(settleMachineCode(def));
    const session = started(new PlaygroundSession(machine));
    session.send({ type: "FACTS", ...payloads.FACTS });
    const first = def.cases.find((c) => c.supported)!;
    expect(session.snapshot!.value).toBe(first.jq.state);
    session.stop();
  });
});

// The smallest chart ELK 0.9.3 threw on, with model order on in its containers: a transition out of a compound state
// (a port on its border) whose own crossing sweep starts with no crossing.
const TRIGGER = '{ "id": "x", "initial": "p", "states": { "p": { "initial": "a", "states": { "a": { "on": { "go": "#x.q" } } } }, "q": {} } }';

describe("the chart's layout", () => {
  const charts = async () => {
    const def = (await loadMachine("issue-layer1"))!;
    return {
      starter: compiled(STARTER_CODE).chart,
      orchestrator: compiled(ORCHESTRATOR_CODE).chart,
      settle: compiled(settleMachineCode(def)).chart,
      // Transitions into a parent's own child, out to the root, and to itself.
      levels: compiled(
        '{ "id": "x", "initial": "p", "states": { "p": { "initial": "a", "on": { "in": ".b", "self": "p", "loop": { "target": "p", "reenter": true } }, "states": { "a": { "on": { "up": "#x.q", "same": "a" } }, "b": {}, "h": { "type": "history" } } }, "q": {} } }',
      ).chart,
      runtimeV1: compiled(exampleFiles("runtime-v1")).chart,
      runtimeV2: compiled(exampleFiles("runtime-v2")).chart,
      trigger: compiled(TRIGGER).chart,
    };
  };

  it("places every state, every transition with its label, and an initial marker per compound state", async () => {
    for (const chart of Object.values(await charts())) {
      const layout = await layoutChart(chart);
      expect(layout.nodes.map((n) => n.node.id).sort()).toEqual(chart.nodes.map((n) => n.id).sort());
      expect(layout.edges).toHaveLength(chart.edges.length);
      for (const e of layout.edges) {
        expect(e.points.length).toBeGreaterThanOrEqual(2);
        expect(e.label).not.toBeNull();
      }
      expect(layout.inits).toHaveLength(chart.nodes.filter((n) => n.kind === "compound" && n.children.length > 0).length);
      // Children sit inside their parents.
      const at = new Map(layout.nodes.map((n) => [n.node.id, n]));
      for (const n of layout.nodes) {
        const parent = n.node.parent === null ? undefined : at.get(n.node.parent);
        if (!parent) continue;
        expect(n.x).toBeGreaterThanOrEqual(parent.x);
        expect(n.y).toBeGreaterThanOrEqual(parent.y);
        expect(n.x + n.width).toBeLessThanOrEqual(parent.x + parent.width + 0.5);
      }
    }
  });

  it("lays out the v2 draft and the trigger chart: ELK takes the graph `elkGraphOf` builds", async () => {
    const { trigger, runtimeV2 } = await charts();
    for (const chart of [trigger, runtimeV2]) {
      await expect(new ELK().layout(elkGraphOf(chart))).resolves.toMatchObject({ id: "__graph" });
      expect((await layoutChart(chart)).nodes).toHaveLength(chart.nodes.length);
    }
  });

  it("puts each compound state's initial state first, left of its siblings", async () => {
    for (const [name, chart] of Object.entries(await charts())) {
      const at = new Map((await layoutChart(chart)).nodes.map((n) => [n.node.id, n]));
      for (const n of chart.nodes.filter((c) => c.initial && c.parent !== null)) {
        const siblings = chart.nodes.filter((c) => c.parent === n.parent && c.kind !== "history");
        for (const s of siblings) expect(at.get(n.id)!.x, `${name}: ${n.id} before ${s.id}`).toBeLessThanOrEqual(at.get(s.id)!.x + 0.5);
      }
    }
  });
});
